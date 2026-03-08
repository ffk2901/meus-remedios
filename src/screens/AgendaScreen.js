// src/screens/AgendaScreen.js
// Agenda diária de remédios ordenada por horário, com calendário histórico.

import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Modal,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { getRemedios, registrarTomada } from '../storage/remediosStorage';
import { getTomados, marcarTomado, desmarcarTomado, getStatusMes } from '../storage/agendaStorage';

// ── Helpers ───────────────────────────────────────────────

function minutosAgora() {
  const n = new Date();
  return n.getHours() * 60 + n.getMinutes();
}

function horarioEmMinutos(horario) {
  const [h, m] = horario.split(':').map(Number);
  return h * 60 + m;
}

function mesmoDia(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatarData(data) {
  const dias = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira',
                'Quinta-feira', 'Sexta-feira', 'Sábado'];
  const meses = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun',
                 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  return `${dias[data.getDay()]}, ${data.getDate()} de ${meses[data.getMonth()]}`;
}

const NOMES_MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

// ── Componente Calendário ─────────────────────────────────

function CalendarioModal({ visivel, onFechar, dataSelecionada, onSelecionarData, statusMes, mesRef, onMudarMes }) {
  const hoje = new Date();
  const hojeInicio = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const ano = mesRef.getFullYear();
  const mes = mesRef.getMonth(); // 0-indexed

  const primeiroDia = new Date(ano, mes, 1).getDay(); // 0=Dom
  const diasNoMes = new Date(ano, mes + 1, 0).getDate();

  const celulas = [];
  for (let i = 0; i < primeiroDia; i++) celulas.push(null);
  for (let d = 1; d <= diasNoMes; d++) celulas.push(d);
  while (celulas.length % 7 !== 0) celulas.push(null);

  return (
    <Modal visible={visivel} transparent animationType="fade" onRequestClose={onFechar}>
      <TouchableOpacity style={estCal.overlay} onPress={onFechar} activeOpacity={1}>
        <TouchableOpacity activeOpacity={1} style={estCal.modal}>

          {/* Navegação de mês */}
          <View style={estCal.mesNav}>
            <TouchableOpacity onPress={() => onMudarMes(-1)} style={estCal.seta}>
              <Ionicons name="chevron-back" size={22} color="#4A90D9" />
            </TouchableOpacity>
            <Text style={estCal.mesTitulo}>{NOMES_MESES[mes]} {ano}</Text>
            <TouchableOpacity onPress={() => onMudarMes(1)} style={estCal.seta}>
              <Ionicons name="chevron-forward" size={22} color="#4A90D9" />
            </TouchableOpacity>
          </View>

          {/* Cabeçalho dias da semana */}
          <View style={estCal.semanaRow}>
            {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((l, i) => (
              <Text key={i} style={estCal.semanaLetra}>{l}</Text>
            ))}
          </View>

          {/* Grade de dias */}
          <View style={estCal.grid}>
            {celulas.map((dia, i) => {
              if (!dia) return <View key={`e${i}`} style={estCal.celula} />;

              const dataEste = new Date(ano, mes, dia);
              const eHoje = mesmoDia(dataEste, hoje);
              const eSelecionado = mesmoDia(dataEste, dataSelecionada);
              const ehVerde = statusMes[dia] === true;
              const ehFuturo = dataEste > hojeInicio;

              return (
                <TouchableOpacity
                  key={dia}
                  style={estCal.celula}
                  onPress={() => { if (!ehFuturo) onSelecionarData(dataEste); }}
                  disabled={ehFuturo}
                >
                  <View style={[
                    estCal.circulo,
                    ehVerde && !eSelecionado && estCal.circuloVerde,
                    eHoje && !eSelecionado && estCal.circuloHoje,
                    eSelecionado && estCal.circuloSelecionado,
                  ]}>
                    <Text style={[
                      estCal.diaTexto,
                      ehVerde && !eSelecionado && estCal.diaTextoVerde,
                      eSelecionado && estCal.diaTextoSelecionado,
                      ehFuturo && estCal.diaTextoFuturo,
                    ]}>
                      {dia}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Botão "Hoje" */}
          <TouchableOpacity style={estCal.btnHoje} onPress={() => onSelecionarData(new Date())}>
            <Text style={estCal.btnHojeTexto}>Hoje</Text>
          </TouchableOpacity>

        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

// ── Tela Principal ────────────────────────────────────────

export default function AgendaScreen() {
  const [itens, setItens] = useState([]);
  const [tomados, setTomados] = useState({});
  const [dataSelecionada, setDataSelecionada] = useState(new Date());
  const [mostrarCalendario, setMostrarCalendario] = useState(false);
  const [mesCalendario, setMesCalendario] = useState(() => {
    const h = new Date();
    return new Date(h.getFullYear(), h.getMonth(), 1);
  });
  const [statusMes, setStatusMes] = useState({});
  const [remediosCached, setRemediosCached] = useState([]);
  const flatListRef = useRef(null);

  // Ao entrar na tela, sempre recarrega para o dia de hoje
  useFocusEffect(
    useCallback(() => {
      const hoje = new Date();
      setDataSelecionada(hoje);
      setMesCalendario(new Date(hoje.getFullYear(), hoje.getMonth(), 1));
      carregarDados(hoje);
    }, [])
  );

  async function carregarDados(data) {
    const [remedios, tomadosData] = await Promise.all([
      getRemedios(),
      getTomados(data),
    ]);

    setRemediosCached(remedios);

    // Para dias passados, exclui remédios cadastrados depois daquela data.
    // Remédios sem dataCadastro (cadastrados antes desta versão) sempre aparecem.
    const dataChave = `${data.getFullYear()}-${data.getMonth() + 1}-${data.getDate()}`;
    const remediosDoDia = remedios.filter(r =>
      !r.dataCadastro || r.dataCadastro <= dataChave
    );

    const lista = [];
    remediosDoDia.forEach(remedio => {
      (remedio.horarios || []).filter(h => h.trim()).forEach(horario => {
        lista.push({ remedio, horario });
      });
    });

    const eHojeFlag = mesmoDia(data, new Date());
    let listaFinal;

    if (eHojeFlag) {
      const agora = minutosAgora();
      const proximos = lista
        .filter(i => horarioEmMinutos(i.horario) >= agora)
        .sort((a, b) => horarioEmMinutos(a.horario) - horarioEmMinutos(b.horario));
      const passados = lista
        .filter(i => horarioEmMinutos(i.horario) < agora)
        .sort((a, b) => horarioEmMinutos(a.horario) - horarioEmMinutos(b.horario));
      listaFinal = [...proximos, ...passados];

      if (listaFinal.length > 0) {
        const idx = proximos.length > 0 ? 0 : passados.length - 1;
        setTimeout(() => {
          flatListRef.current?.scrollToIndex({ index: idx, animated: true, viewPosition: 0 });
        }, 150);
      }
    } else {
      // Dia passado ou futuro: ordena por horário crescente, sem badges
      listaFinal = lista.sort((a, b) => horarioEmMinutos(a.horario) - horarioEmMinutos(b.horario));
    }

    setItens(listaFinal);
    setTomados(tomadosData);
  }

  async function carregarStatusMes(mesRef, remedios) {
    const base = remedios ?? remediosCached;
    const totalEsperado = base.reduce(
      (sum, r) => sum + (r.horarios || []).filter(h => h.trim()).length, 0
    );
    const ano = mesRef.getFullYear();
    const mes = mesRef.getMonth() + 1; // converte para 1-indexado
    const status = await getStatusMes(ano, mes, totalEsperado);
    setStatusMes(status);
  }

  async function abrirCalendario() {
    await carregarStatusMes(mesCalendario);
    setMostrarCalendario(true);
  }

  async function mudarMes(delta) {
    const novoMes = new Date(mesCalendario.getFullYear(), mesCalendario.getMonth() + delta, 1);
    setMesCalendario(novoMes);
    await carregarStatusMes(novoMes);
  }

  async function selecionarData(data) {
    setMostrarCalendario(false);
    setDataSelecionada(data);
    await carregarDados(data);
  }

  async function handleTomar(remedio, horario) {
    const chave = `${remedio.id}_${horario}`;
    const jaTomado = !!tomados[chave];

    if (jaTomado) {
      await desmarcarTomado(remedio.id, horario, dataSelecionada);
      setTomados(prev => { const n = { ...prev }; delete n[chave]; return n; });
    } else {
      if (remedio.quantidadeAtual <= 0) {
        Alert.alert('Estoque zerado', `Você não tem mais comprimidos de ${remedio.nome}!`);
        return;
      }
      await marcarTomado(remedio.id, horario, dataSelecionada);
      setTomados(prev => ({ ...prev, [chave]: true }));

      // Decrementa estoque apenas ao marcar tomada de hoje
      if (mesmoDia(dataSelecionada, new Date())) {
        const atualizado = await registrarTomada(remedio.id);
        if (atualizado && atualizado.quantidadeAtual <= 5 && atualizado.quantidadeAtual > 0) {
          Alert.alert(
            '⚠️ Estoque baixo!',
            `Só restam ${atualizado.quantidadeAtual} comprimidos de ${atualizado.nome}. Lembre-se de comprar mais!`
          );
        }
      }
    }
  }

  const eHoje = mesmoDia(dataSelecionada, new Date());
  const totalTomados = Object.keys(tomados).filter(k =>
    itens.some(i => `${i.remedio.id}_${i.horario}` === k)
  ).length;

  function renderItem({ item, index }) {
    const chave = `${item.remedio.id}_${item.horario}`;
    const tomado = !!tomados[chave];
    const agora = minutosAgora();
    const minutos = horarioEmMinutos(item.horario);
    const emBreve = eHoje && !tomado && minutos >= agora && minutos <= agora + 60;
    const proximo = eHoje && !tomado && index === 0 && minutos >= agora;

    return (
      <View style={[styles.card, tomado && styles.cardTomado]}>
        {/* Coluna do horário */}
        <View style={styles.colHorario}>
          <Text style={[styles.horario, tomado && styles.horarioTomado]}>
            {item.horario}
          </Text>
          {proximo && (
            <View style={styles.badgeProximo}>
              <Text style={styles.badgeTexto}>Próximo</Text>
            </View>
          )}
          {emBreve && !proximo && (
            <View style={styles.badgeEmBreve}>
              <Text style={styles.badgeTexto}>Em breve</Text>
            </View>
          )}
        </View>

        {/* Coluna do remédio */}
        <View style={styles.colRemedio}>
          <Text style={[styles.nome, tomado && styles.nomeTomado]} numberOfLines={1}>
            {item.remedio.nome}
          </Text>
          <Text style={styles.dosagem}>{item.remedio.dosagem}</Text>
        </View>

        {/* Botão Tomar / Tomei */}
        <TouchableOpacity
          style={[styles.botao, tomado && styles.botaoTomado]}
          onPress={() => handleTomar(item.remedio, item.horario)}
        >
          {tomado ? (
            <>
              <Ionicons name="checkmark-circle" size={16} color="#fff" />
              <Text style={[styles.botaoTexto, styles.botaoTextoTomado]}>Tomei</Text>
            </>
          ) : (
            <Text style={styles.botaoTexto}>Tomar</Text>
          )}
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Cabeçalho: toque na data abre o calendário */}
      <TouchableOpacity style={styles.cabecalho} onPress={abrirCalendario} activeOpacity={0.85}>
        <View style={styles.cabecalhoEsq}>
          <Text style={styles.data}>{formatarData(dataSelecionada)}</Text>
          <Ionicons name="calendar-outline" size={15} color="#D6EAFF" style={{ marginLeft: 6 }} />
        </View>
        {itens.length > 0 && (
          <Text style={styles.progresso}>
            {totalTomados}/{itens.length} tomados
          </Text>
        )}
      </TouchableOpacity>

      {itens.length === 0 ? (
        <View style={styles.vazio}>
          <Ionicons name="calendar-outline" size={80} color="#ccc" />
          <Text style={styles.vazioTexto}>Nenhum horário cadastrado</Text>
          <Text style={styles.vazioSub}>
            Adicione horários aos seus remédios para vê-los aqui
          </Text>
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={itens}
          keyExtractor={item => `${item.remedio.id}_${item.horario}`}
          renderItem={renderItem}
          contentContainerStyle={styles.lista}
          onScrollToIndexFailed={({ index }) => {
            setTimeout(() => {
              flatListRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0 });
            }, 300);
          }}
        />
      )}

      <CalendarioModal
        visivel={mostrarCalendario}
        onFechar={() => setMostrarCalendario(false)}
        dataSelecionada={dataSelecionada}
        onSelecionarData={selecionarData}
        statusMes={statusMes}
        mesRef={mesCalendario}
        onMudarMes={mudarMes}
      />
    </View>
  );
}

// ── Estilos da tela ───────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F0F4F8' },

  cabecalho: {
    backgroundColor: '#4A90D9',
    paddingHorizontal: 20,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cabecalhoEsq: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  data: { fontSize: 15, fontWeight: 'bold', color: '#fff' },
  progresso: { fontSize: 13, color: '#D6EAFF' },

  lista: { padding: 14 },

  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.07,
    shadowRadius: 4,
    elevation: 2,
  },
  cardTomado: {
    backgroundColor: '#F0FBF4',
    borderLeftWidth: 4,
    borderLeftColor: '#27AE60',
  },

  colHorario: {
    width: 64,
    alignItems: 'center',
    marginRight: 12,
  },
  horario: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4A90D9',
  },
  horarioTomado: {
    color: '#27AE60',
  },
  badgeProximo: {
    backgroundColor: '#E74C3C',
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
    marginTop: 4,
  },
  badgeEmBreve: {
    backgroundColor: '#F39C12',
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
    marginTop: 4,
  },
  badgeTexto: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '700',
  },

  colRemedio: {
    flex: 1,
    marginRight: 10,
  },
  nome: {
    fontSize: 15,
    fontWeight: '700',
    color: '#2C3E50',
    marginBottom: 2,
  },
  nomeTomado: {
    color: '#7F8C8D',
    textDecorationLine: 'line-through',
  },
  dosagem: {
    fontSize: 13,
    color: '#7F8C8D',
  },

  botao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1.5,
    borderColor: '#D0D0D0',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: '#fff',
  },
  botaoTomado: {
    backgroundColor: '#27AE60',
    borderColor: '#27AE60',
  },
  botaoTexto: {
    fontSize: 13,
    fontWeight: '700',
    color: '#555',
  },
  botaoTextoTomado: {
    color: '#fff',
  },

  vazio: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  vazioTexto: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#aaa',
    marginTop: 20,
    textAlign: 'center',
  },
  vazioSub: {
    fontSize: 14,
    color: '#bbb',
    marginTop: 8,
    textAlign: 'center',
  },
});

// ── Estilos do calendário ─────────────────────────────────

const estCal = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modal: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 20,
    width: 320,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 14,
    elevation: 12,
  },

  mesNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  seta: { padding: 6 },
  mesTitulo: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2C3E50',
  },

  semanaRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  semanaLetra: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: '#95A5A6',
  },

  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  celula: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 2,
  },
  circulo: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  circuloVerde: {
    backgroundColor: '#27AE60',
  },
  circuloHoje: {
    borderWidth: 2,
    borderColor: '#4A90D9',
  },
  circuloSelecionado: {
    backgroundColor: '#4A90D9',
  },
  diaTexto: {
    fontSize: 14,
    color: '#2C3E50',
    fontWeight: '500',
  },
  diaTextoVerde: {
    color: '#fff',
    fontWeight: '700',
  },
  diaTextoSelecionado: {
    color: '#fff',
    fontWeight: '700',
  },
  diaTextoFuturo: {
    color: '#ccc',
  },

  btnHoje: {
    marginTop: 14,
    alignSelf: 'center',
    paddingVertical: 8,
    paddingHorizontal: 28,
    borderRadius: 10,
    backgroundColor: '#EAF3FB',
  },
  btnHojeTexto: {
    color: '#4A90D9',
    fontWeight: '700',
    fontSize: 14,
  },
});
