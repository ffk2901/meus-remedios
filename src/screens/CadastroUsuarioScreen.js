// src/screens/CadastroUsuarioScreen.js
// Tela de cadastro/edição do perfil do usuário.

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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { salvarUsuario, getUsuario } from '../storage/usuarioStorage';

// ── Máscaras ─────────────────────────────────────────────

function mascaraData(valor) {
  const n = valor.replace(/\D/g, '').slice(0, 8);
  if (n.length <= 2) return n;
  if (n.length <= 4) return `${n.slice(0, 2)}/${n.slice(2)}`;
  return `${n.slice(0, 2)}/${n.slice(2, 4)}/${n.slice(4)}`;
}

function mascaraCPF(valor) {
  const n = valor.replace(/\D/g, '').slice(0, 11);
  if (n.length <= 3) return n;
  if (n.length <= 6) return `${n.slice(0, 3)}.${n.slice(3)}`;
  if (n.length <= 9) return `${n.slice(0, 3)}.${n.slice(3, 6)}.${n.slice(6)}`;
  return `${n.slice(0, 3)}.${n.slice(3, 6)}.${n.slice(6, 9)}-${n.slice(9)}`;
}

function mascaraCEP(valor) {
  const n = valor.replace(/\D/g, '').slice(0, 8);
  if (n.length <= 5) return n;
  return `${n.slice(0, 5)}-${n.slice(5)}`;
}

function validarCPF(cpf) {
  const n = cpf.replace(/\D/g, '');
  if (n.length !== 11 || /^(\d)\1+$/.test(n)) return false;
  let soma = 0;
  for (let i = 0; i < 9; i++) soma += parseInt(n[i]) * (10 - i);
  let r = (soma * 10) % 11;
  if (r === 10 || r === 11) r = 0;
  if (r !== parseInt(n[9])) return false;
  soma = 0;
  for (let i = 0; i < 10; i++) soma += parseInt(n[i]) * (11 - i);
  r = (soma * 10) % 11;
  if (r === 10 || r === 11) r = 0;
  return r === parseInt(n[10]);
}

// ─────────────────────────────────────────────────────────

export default function CadastroUsuarioScreen({ route, navigation }) {
  const modoEdicao = route.params?.modoEdicao ?? false;

  const [nome, setNome] = useState('');
  const [dataNascimento, setDataNascimento] = useState('');
  const [cpf, setCpf] = useState('');
  const [cep, setCep] = useState('');
  const [logradouro, setLogradouro] = useState('');
  const [numero, setNumero] = useState('');
  const [complemento, setComplemento] = useState('');
  const [bairro, setBairro] = useState('');
  const [cidade, setCidade] = useState('');
  const [uf, setUf] = useState('');
  const [buscandoCep, setBuscandoCep] = useState(false);

  useEffect(() => {
    if (modoEdicao) {
      getUsuario().then(u => {
        if (!u) return;
        setNome(u.nome || '');
        setDataNascimento(u.dataNascimento || '');
        setCpf(u.cpf || '');
        setCep(u.cep || '');
        setLogradouro(u.logradouro || '');
        setNumero(u.numero || '');
        setComplemento(u.complemento || '');
        setBairro(u.bairro || '');
        setCidade(u.cidade || '');
        setUf(u.uf || '');
      });
    }
  }, []);

  async function buscarCep(cepMascarado) {
    const limpo = cepMascarado.replace(/\D/g, '');
    if (limpo.length !== 8) return;
    setBuscandoCep(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${limpo}/json/`);
      const dados = await res.json();
      if (dados.erro) {
        Alert.alert('CEP inválido', 'Não encontramos esse CEP.');
        setLogradouro(''); setBairro(''); setCidade(''); setUf('');
      } else {
        setLogradouro(dados.logradouro || '');
        setBairro(dados.bairro || '');
        setCidade(dados.localidade || '');
        setUf(dados.uf || '');
      }
    } catch {
      // sem internet, não bloqueia o fluxo
    } finally {
      setBuscandoCep(false);
    }
  }

  async function salvar() {
    if (!nome.trim()) {
      Alert.alert('Atenção', 'Digite seu nome completo.'); return;
    }
    if (dataNascimento.replace(/\D/g, '').length !== 8) {
      Alert.alert('Atenção', 'Digite sua data de nascimento completa.'); return;
    }
    if (cpf.replace(/\D/g, '').length !== 11) {
      Alert.alert('Atenção', 'Digite seu CPF completo.'); return;
    }
    if (!validarCPF(cpf)) {
      Alert.alert('CPF inválido', 'O CPF informado não é válido.'); return;
    }
    if (cep.replace(/\D/g, '').length !== 8) {
      Alert.alert('Atenção', 'Digite seu CEP completo.'); return;
    }

    await salvarUsuario({
      nome: nome.trim(),
      dataNascimento,
      cpf,
      cep,
      logradouro,
      numero: numero.trim(),
      complemento: complemento.trim(),
      bairro,
      cidade,
      uf,
    });

    if (modoEdicao) {
      navigation.goBack();
    } else {
      navigation.replace('Home');
    }
  }

  const primeiroNome = nome.trim().split(' ')[0];
  const enderecoPreenchido = !!(logradouro || bairro || cidade);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>

        <View style={styles.cabecalho}>
          <Ionicons name="person-circle-outline" size={72} color="#4A90D9" />
          <Text style={styles.titulo}>
            {modoEdicao && primeiroNome ? `Olá, ${primeiroNome}!` : 'Bem-vindo!'}
          </Text>
          <Text style={styles.subtitulo}>
            {modoEdicao
              ? 'Atualize suas informações abaixo'
              : 'Precisamos de alguns dados para personalizar o app para você'}
          </Text>
        </View>

        {/* ── Dados pessoais ── */}
        <Text style={styles.secao}>Dados pessoais</Text>

        <Text style={styles.label}>Nome completo *</Text>
        <TextInput
          style={styles.input}
          placeholder="Ex: João da Silva"
          value={nome}
          onChangeText={setNome}
          autoCapitalize="words"
        />

        <Text style={styles.label}>Data de nascimento *</Text>
        <TextInput
          style={styles.input}
          placeholder="DD/MM/AAAA"
          value={dataNascimento}
          onChangeText={v => setDataNascimento(mascaraData(v))}
          keyboardType="numeric"
          maxLength={10}
        />

        <Text style={styles.label}>CPF *</Text>
        <TextInput
          style={styles.input}
          placeholder="000.000.000-00"
          value={cpf}
          onChangeText={v => setCpf(mascaraCPF(v))}
          keyboardType="numeric"
          maxLength={14}
        />

        {/* ── Endereço ── */}
        <Text style={styles.secao}>Endereço</Text>

        <Text style={styles.label}>CEP *</Text>
        <View style={styles.cepRow}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="00000-000"
            value={cep}
            onChangeText={v => {
              const m = mascaraCEP(v);
              setCep(m);
              if (m.replace(/\D/g, '').length === 8) buscarCep(m);
            }}
            keyboardType="numeric"
            maxLength={9}
          />
          {buscandoCep && (
            <ActivityIndicator size="small" color="#4A90D9" style={{ marginLeft: 12 }} />
          )}
        </View>

        {enderecoPreenchido && (
          <>
            <Text style={styles.label}>Logradouro</Text>
            <TextInput
              style={styles.input}
              placeholder="Rua, Avenida..."
              value={logradouro}
              onChangeText={setLogradouro}
              autoCapitalize="words"
            />

            <View style={styles.linha}>
              <View style={{ flex: 1, marginRight: 10 }}>
                <Text style={styles.label}>Número</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ex: 123"
                  value={numero}
                  onChangeText={setNumero}
                  keyboardType="default"
                />
              </View>
              <View style={{ flex: 2 }}>
                <Text style={styles.label}>Complemento</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Apto, Bloco... (opcional)"
                  value={complemento}
                  onChangeText={setComplemento}
                  autoCapitalize="words"
                />
              </View>
            </View>

            <Text style={styles.label}>Bairro</Text>
            <TextInput
              style={styles.input}
              placeholder="Bairro"
              value={bairro}
              onChangeText={setBairro}
              autoCapitalize="words"
            />

            <View style={styles.linha}>
              <View style={{ flex: 3, marginRight: 10 }}>
                <Text style={styles.label}>Cidade</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Cidade"
                  value={cidade}
                  onChangeText={setCidade}
                  autoCapitalize="words"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>UF</Text>
                <TextInput
                  style={styles.input}
                  placeholder="SP"
                  value={uf}
                  onChangeText={v => setUf(v.toUpperCase().slice(0, 2))}
                  autoCapitalize="characters"
                  maxLength={2}
                />
              </View>
            </View>
          </>
        )}

        <TouchableOpacity style={styles.botaoSalvar} onPress={salvar}>
          <Text style={styles.botaoSalvarTexto}>
            {modoEdicao ? 'Salvar alterações' : 'Começar a usar o app'}
          </Text>
        </TouchableOpacity>

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F0F4F8' },
  content: { padding: 24, paddingBottom: 48 },

  cabecalho: {
    alignItems: 'center',
    marginBottom: 8,
    marginTop: 8,
  },
  titulo: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginTop: 14,
  },
  subtitulo: {
    fontSize: 14,
    color: '#7F8C8D',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
    paddingHorizontal: 16,
  },

  secao: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4A90D9',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: 24,
    marginBottom: 2,
    borderBottomWidth: 1,
    borderBottomColor: '#D6EAFF',
    paddingBottom: 6,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    color: '#2C3E50',
    marginBottom: 6,
    marginTop: 14,
  },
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
  cepRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  linha: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },

  botaoSalvar: {
    backgroundColor: '#4A90D9',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 36,
    shadowColor: '#4A90D9',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  botaoSalvarTexto: {
    color: '#fff',
    fontSize: 17,
    fontWeight: 'bold',
  },
});
