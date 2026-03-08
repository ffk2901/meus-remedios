// src/screens/CadastroRemedioScreen.js
// Tela para cadastrar um novo remédio ou editar um existente.

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { adicionarRemedio, atualizarRemedio, removerRemedio } from '../storage/remediosStorage';
import { agendarNotificacao, cancelarTodasNotificacoes, pedirPermissaoNotificacao } from '../utils/notificacoes';

// ─────────────────────────────────────────────────────────
// CONFIGURAÇÃO DA API DE OCR
// Obtenha sua chave gratuita em: https://ocr.space/ocrapi
// Cadastro rápido só com e-mail, sem cartão de crédito.
// ─────────────────────────────────────────────────────────
const OCR_API_KEY = 'helloworld'; // substitua pela sua chave gratuita

// Gera um id único para cada remédio
function gerarId() {
  return Date.now().toString() + Math.random().toString(36).substring(2, 11);
}

export default function CadastroRemedioScreen({ route, navigation }) {
  const remedioExistente = route.params?.remedio;
  const editando = !!remedioExistente;

  const [nome, setNome] = useState('');
  const [dosagem, setDosagem] = useState('');
  const [quantidadeTotal, setQuantidadeTotal] = useState('');
  const [quantidadeAtual, setQuantidadeAtual] = useState('');
  const [horarios, setHorarios] = useState(['']);
  const [fotoUri, setFotoUri] = useState(null);
  const [analisando, setAnalisando] = useState(false);

  useEffect(() => {
    if (editando) {
      setNome(remedioExistente.nome);
      setDosagem(remedioExistente.dosagem);
      setQuantidadeTotal(String(remedioExistente.quantidadeTotal));
      setQuantidadeAtual(String(remedioExistente.quantidadeAtual));
      setHorarios(remedioExistente.horarios || ['']);
    }
  }, []);

  // ── FOTO E OCR ──────────────────────────────────────────

  async function tirarFoto() {
    const permissao = await ImagePicker.requestCameraPermissionsAsync();
    if (!permissao.granted) {
      Alert.alert('Permissão necessária', 'Precisamos de acesso à câmera para identificar o remédio.');
      return;
    }

    const resultado = await ImagePicker.launchCameraAsync({
      quality: 0.7,
    });

    if (!resultado.canceled && resultado.assets[0]) {
      setFotoUri(resultado.assets[0].uri);
      await analisarImagem(resultado.assets[0].uri);
    }
  }

  async function analisarImagem(uri) {
    setAnalisando(true);
    try {
      // Reduz o tamanho da imagem para envio mais rápido
      const imagemProcessada = await ImageManipulator.manipulate(uri)
        .resize({ width: 1000 })
        .renderAsync();
      const imagemSalva = await imagemProcessada.saveAsync({
        compress: 0.7,
        format: SaveFormat.JPEG,
        base64: true,
      });

      const formData = new FormData();
      formData.append('base64Image', `data:image/jpeg;base64,${imagemSalva.base64}`);
      formData.append('language', 'por');
      formData.append('isOverlayRequired', 'true');
      formData.append('OCREngine', '2');

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);

      let resposta;
      try {
        resposta = await fetch('https://api.ocr.space/parse/image', {
          method: 'POST',
          headers: { apikey: OCR_API_KEY },
          body: formData,
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeoutId);
      }

      const dados = await resposta.json();
      const texto = dados?.ParsedResults?.[0]?.ParsedText || '';
      const linhasOverlay = dados?.ParsedResults?.[0]?.TextOverlay?.Lines || [];

      if (texto.trim()) {
        preencherCamposComOCR(texto, linhasOverlay);
      } else {
        Alert.alert(
          'Não identificado',
          'Não foi possível ler o texto da imagem.\n\nDicas:\n• Aproxime mais a câmera\n• Certifique que a embalagem está bem iluminada\n• Enquadre o nome e dosagem do remédio'
        );
      }
    } catch (erro) {
      if (erro.name === 'AbortError') {
        Alert.alert('Tempo esgotado', 'A análise demorou muito. Verifique sua internet e tente novamente.');
      } else {
        Alert.alert('Erro de conexão', 'Verifique sua internet e tente novamente.');
      }
    } finally {
      setAnalisando(false);
    }
  }

  function preencherCamposComOCR(texto, linhasOverlay = []) {
    const linhasTexto = texto.split('\n').map(l => l.trim()).filter(l => l.length > 1);

    // Extrai dosagem: padrões como 500mg, 10mg/mL, 0,5mg, 400mg+250mg
    const matchDosagem = texto.match(/[\d.,]+\s*(?:mg|mcg|g|mL|UI|µg)(?:\s*\/\s*(?:mL|kg|comp\w*))?/i);
    if (matchDosagem) setDosagem(matchDosagem[0].trim());

    // Extrai quantidade: padrões como "30 comprimidos", "20 cápsulas", "c/ 30 comp"
    const matchQtd = texto.match(/(?:c\/|com\s+)?(\d+)\s*(?:comprimidos?|cápsulas?|caps?\.?|comp\.?|drágeas?|unidades?|un\.?)/i);
    if (matchQtd) {
      setQuantidadeTotal(matchQtd[1]);
      setQuantidadeAtual(matchQtd[1]);
    }

    // Filtros comuns a ambas as estratégias
    const ignorar = /^(bula|lote|fab|val|ms|registro|anvisa|cnpj|rua|av\.|data|produto)/i;
    const ehDosagem = /[\d.,]+\s*(?:mg|mcg|g|mL|UI|µg)/i;

    let nomeEncontrado = '';

    // Estratégia 1: usa o overlay para encontrar a linha com maior altura de fonte
    // (letra maior = nome mais em evidência na embalagem)
    if (linhasOverlay.length > 0) {
      const candidatos = linhasOverlay
        .filter(linha => {
          const t = (linha.LineText || '').trim();
          return t.length >= 3 && !ignorar.test(t) && !ehDosagem.test(t) && !/^\d[\d.,\s]*$/.test(t);
        })
        .sort((a, b) => (b.MaxHeight || 0) - (a.MaxHeight || 0));

      if (candidatos.length > 0) {
        nomeEncontrado = candidatos[0].LineText.trim();
      }
    }

    // Estratégia 2 (fallback): primeira linha válida do texto plano
    if (!nomeEncontrado) {
      nomeEncontrado = linhasTexto.find(l =>
        l.length >= 3 &&
        !/^\d[\d.,\s]*$/.test(l) &&
        !ignorar.test(l) &&
        !ehDosagem.test(l)
      ) || '';
    }

    if (nomeEncontrado) setNome(nomeEncontrado);

    Alert.alert(
      'Remédio identificado!',
      'Os campos foram preenchidos automaticamente.\nRevise as informações antes de salvar.',
      [{ text: 'Ok, vou revisar' }]
    );
  }

  // ── HORÁRIOS ────────────────────────────────────────────

  function adicionarHorario() {
    setHorarios([...horarios, '']);
  }

  function removerHorario(index) {
    const novos = horarios.filter((_, i) => i !== index);
    setHorarios(novos.length > 0 ? novos : ['']);
  }

  function aplicarMascaraHorario(valor) {
    const numeros = valor.replace(/\D/g, '');
    if (numeros.length <= 2) return numeros;
    return `${numeros.slice(0, 2)}:${numeros.slice(2, 4)}`;
  }

  function atualizarHorario(index, valor) {
    const novos = [...horarios];
    novos[index] = aplicarMascaraHorario(valor);
    setHorarios(novos);
  }

  function validarHorario(horario) {
    return /^([01]\d|2[0-3]):([0-5]\d)$/.test(horario);
  }

  // ── SALVAR ───────────────────────────────────────────────

  async function salvar() {
    if (!nome.trim()) { Alert.alert('Atenção', 'Digite o nome do remédio.'); return; }
    if (!dosagem.trim()) { Alert.alert('Atenção', 'Digite a dosagem (ex: 500mg).'); return; }
    if (!quantidadeTotal || isNaN(quantidadeTotal) || Number(quantidadeTotal) <= 0) {
      Alert.alert('Atenção', 'Digite uma quantidade total válida.'); return;
    }
    if (!quantidadeAtual || isNaN(quantidadeAtual) || Number(quantidadeAtual) < 0) {
      Alert.alert('Atenção', 'Digite a quantidade atual válida.'); return;
    }

    const horariosFiltrados = horarios.filter(h => h.trim() !== '');
    for (const h of horariosFiltrados) {
      if (!validarHorario(h)) {
        Alert.alert('Atenção', `Horário "${h}" inválido. Use o formato HH:MM (ex: 08:00).`);
        return;
      }
    }

    const temPermissao = await pedirPermissaoNotificacao();
    let notificacaoIds = [];
    if (temPermissao && horariosFiltrados.length > 0) {
      if (editando) await cancelarTodasNotificacoes(remedioExistente);
      const remedioTemp = { nome, dosagem };
      for (const horario of horariosFiltrados) {
        const id = await agendarNotificacao(remedioTemp, horario);
        notificacaoIds.push(id);
      }
    }

    const hoje = new Date();
    const dataCadastro = editando
      ? (remedioExistente.dataCadastro ?? `${hoje.getFullYear()}-${hoje.getMonth() + 1}-${hoje.getDate()}`)
      : `${hoje.getFullYear()}-${hoje.getMonth() + 1}-${hoje.getDate()}`;

    const remedio = {
      id: editando ? remedioExistente.id : gerarId(),
      nome: nome.trim(),
      dosagem: dosagem.trim(),
      quantidadeTotal: Number(quantidadeTotal),
      quantidadeAtual: Number(quantidadeAtual),
      horarios: horariosFiltrados,
      notificacaoIds,
      dataCadastro,
    };

    if (editando) {
      await atualizarRemedio(remedio);
      navigation.goBack();
    } else {
      await adicionarRemedio(remedio);
      // Limpa o formulário para a próxima vez que a aba for usada
      setNome('');
      setDosagem('');
      setQuantidadeTotal('');
      setQuantidadeAtual('');
      setHorarios(['']);
      setFotoUri(null);
      // Volta para a aba Meus Remédios
      navigation.navigate('Home');
    }
  }

  async function handleExcluir() {
    Alert.alert('Excluir remédio', `Deseja excluir ${remedioExistente.nome}?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir', style: 'destructive',
        onPress: async () => {
          await cancelarTodasNotificacoes(remedioExistente);
          await removerRemedio(remedioExistente.id);
          navigation.goBack();
        },
      },
    ]);
  }

  // ── RENDER ───────────────────────────────────────────────

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>

        {/* ── BLOCO DE FOTO ── */}
        <View style={styles.blocoFoto}>
          <Text style={styles.blocoFotoTitulo}>
            <Ionicons name="camera" size={16} color="#4A90D9" /> Identificar pelo celular
          </Text>
          <Text style={styles.blocoFotoSubtitulo}>
            Tire foto da embalagem ou cartela e preencheremos os campos automaticamente
          </Text>

          <TouchableOpacity
            style={[styles.botaoFoto, analisando && styles.botaoFotoDesabilitado]}
            onPress={tirarFoto}
            disabled={analisando}
          >
            {analisando ? (
              <>
                <ActivityIndicator size="small" color="#fff" />
                <Text style={styles.botaoFotoTexto}>Analisando imagem...</Text>
              </>
            ) : (
              <>
                <Ionicons name="camera-outline" size={22} color="#fff" />
                <Text style={styles.botaoFotoTexto}>
                  {fotoUri ? 'Tirar nova foto' : 'Fotografar embalagem / cartela'}
                </Text>
              </>
            )}
          </TouchableOpacity>

          {fotoUri && !analisando && (
            <Image source={{ uri: fotoUri }} style={styles.preview} resizeMode="cover" />
          )}
        </View>

        {/* ── CAMPOS DO FORMULÁRIO ── */}
        <Text style={styles.label}>Nome do remédio *</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex: Paracetamol"
          value={nome}
          onChangeText={setNome}
        />

        <Text style={styles.label}>Dosagem *</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex: 500mg, 1 comprimido"
          value={dosagem}
          onChangeText={setDosagem}
        />

        <Text style={styles.label}>Quantidade total na cartela *</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex: 30"
          value={quantidadeTotal}
          onChangeText={setQuantidadeTotal}
          keyboardType="numeric"
        />

        <Text style={styles.label}>Quantidade atual disponível *</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex: 30"
          value={quantidadeAtual}
          onChangeText={setQuantidadeAtual}
          keyboardType="numeric"
        />

        <Text style={styles.label}>Horários para tomar</Text>
        <Text style={styles.sublabel}>Digite apenas os números (ex: 0800 → 08:00)</Text>

        {horarios.map((horario, index) => (
          <View key={index} style={styles.horarioRow}>
            <TextInput
              style={[styles.input, styles.horarioInput]}
              placeholder="08:00"
              value={horario}
              onChangeText={valor => atualizarHorario(index, valor)}
              keyboardType="numeric"
              maxLength={5}
            />
            <TouchableOpacity onPress={() => removerHorario(index)} style={styles.botaoRemoverHorario}>
              <Ionicons name="remove-circle" size={26} color="#E74C3C" />
            </TouchableOpacity>
          </View>
        ))}

        <TouchableOpacity style={styles.botaoAddHorario} onPress={adicionarHorario}>
          <Ionicons name="add-circle-outline" size={20} color="#4A90D9" />
          <Text style={styles.botaoAddHorarioTexto}>Adicionar horário</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.botaoSalvar} onPress={salvar}>
          <Text style={styles.botaoSalvarTexto}>
            {editando ? 'Salvar alterações' : 'Cadastrar remédio'}
          </Text>
        </TouchableOpacity>

        {editando && (
          <TouchableOpacity style={styles.botaoExcluir} onPress={handleExcluir}>
            <Ionicons name="trash-outline" size={18} color="#E74C3C" />
            <Text style={styles.botaoExcluirTexto}>Excluir remédio</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F0F4F8' },
  content: { padding: 20, paddingBottom: 40 },

  // Bloco de foto
  blocoFoto: {
    backgroundColor: '#EAF3FB',
    borderRadius: 16,
    padding: 16,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#BDD9F2',
  },
  blocoFotoTitulo: {
    fontSize: 15,
    fontWeight: '700',
    color: '#2C3E50',
    marginBottom: 4,
  },
  blocoFotoSubtitulo: {
    fontSize: 13,
    color: '#5D7A8A',
    marginBottom: 12,
    lineHeight: 18,
  },
  botaoFoto: {
    backgroundColor: '#4A90D9',
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  botaoFotoDesabilitado: {
    backgroundColor: '#95B8D9',
  },
  botaoFotoTexto: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  preview: {
    width: '100%',
    height: 160,
    borderRadius: 10,
    marginTop: 12,
  },

  // Campos
  label: { fontSize: 15, fontWeight: '600', color: '#2C3E50', marginBottom: 6, marginTop: 16 },
  sublabel: { fontSize: 12, color: '#95A5A6', marginBottom: 6, marginTop: -4 },
  input: {
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#2C3E50',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  horarioRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  horarioInput: { flex: 1, marginRight: 10, marginBottom: 0 },
  botaoRemoverHorario: { padding: 4 },
  botaoAddHorario: { flexDirection: 'row', alignItems: 'center', marginTop: 8, marginBottom: 24, gap: 6 },
  botaoAddHorarioTexto: { color: '#4A90D9', fontSize: 15, fontWeight: '500' },
  botaoSalvar: {
    backgroundColor: '#4A90D9',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#4A90D9',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  botaoSalvarTexto: { color: '#fff', fontSize: 17, fontWeight: 'bold' },
  botaoExcluir: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    marginTop: 20, gap: 6, padding: 12,
  },
  botaoExcluirTexto: { color: '#E74C3C', fontSize: 15, fontWeight: '500' },
});
