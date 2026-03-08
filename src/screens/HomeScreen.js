// src/screens/HomeScreen.js
// Tela inicial do app — mostra a lista de remédios cadastrados.

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import * as Location from 'expo-location';
import { getRemedios } from '../storage/remediosStorage';
import { getUsuario } from '../storage/usuarioStorage';

export default function HomeScreen({ navigation }) {
  const [remedios, setRemedios] = useState([]);
  const [primeiroNome, setPrimeiroNome] = useState('');
  const [modalFarmacias, setModalFarmacias] = useState(false);
  const [farmacias, setFarmacias] = useState([]);
  const [buscandoFarmacias, setBuscandoFarmacias] = useState(false);
  const [remedioParaComprar, setRemedioParaComprar] = useState(null);

  // Recarrega remédios e usuário sempre que a aba fica em foco
  useFocusEffect(
    useCallback(() => {
      carregarRemedios();
      carregarUsuario();
    }, [])
  );

  async function carregarRemedios() {
    const lista = await getRemedios();
    setRemedios(lista);
  }

  async function carregarUsuario() {
    const usuario = await getUsuario();
    if (usuario?.nome) {
      setPrimeiroNome(usuario.nome.trim().split(' ')[0]);
    }
  }

  // ── Farmácias próximas ───────────────────────────────────

  function calcularDistancia(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  // Apenas redes com URL de busca verificada
  const REDES_CONHECIDAS = [
    { regex: /drogasil/i,                                  urlBase: 'https://www.drogasil.com.br/search?w=' },
    { regex: /droga\s*raia|drogaraia/i,                    urlBase: 'https://www.drogaraia.com.br/search?w=' },
    { regex: /ultrafarma/i,                                urlBase: 'https://www.ultrafarma.com.br/busca?q=' },
    { regex: /drogaria\s*s[ãa]o\s*paulo/i,                urlBase: 'https://www.drogariasaopaulo.com.br/pesquisa?q=' },
  ];

  function redeConhecida(nome) {
    return REDES_CONHECIDAS.find(r => r.regex.test(nome)) ?? null;
  }

  function urlBuscaMedicamento(farmacia, termo) {
    const rede = redeConhecida(farmacia.nome);
    return rede ? rede.urlBase + encodeURIComponent(termo) : null;
  }

  function formatarDistancia(metros) {
    return metros < 1000 ? `${metros}m` : `${(metros / 1000).toFixed(1).replace('.', ',')}km`;
  }

  async function buscarFarmacias(remedio) {
    setRemedioParaComprar(remedio);
    setBuscandoFarmacias(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Localização necessária', 'Precisamos da sua localização para encontrar farmácias próximas.');
        return;
      }

      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { latitude, longitude } = loc.coords;

      const query = `[out:json][timeout:15];(node["amenity"="pharmacy"](around:1000,${latitude},${longitude});way["amenity"="pharmacy"](around:1000,${latitude},${longitude}););out center;`;
      const resposta = await fetch(`https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`);
      const dados = await resposta.json();

      const lista = (dados.elements || [])
        .filter(e => e.tags?.name && redeConhecida(e.tags.name))
        .map(e => ({
          id: String(e.id),
          nome: e.tags.name,
          distancia: calcularDistancia(latitude, longitude, e.lat ?? e.center?.lat, e.lon ?? e.center?.lon),
        }))
        .sort((a, b) => a.distancia - b.distancia);

      if (lista.length === 0) {
        Alert.alert('Nenhuma farmácia encontrada', 'Não há farmácias das redes suportadas num raio de 1km da sua localização.');
        return;
      }

      setFarmacias(lista);
      setModalFarmacias(true);
    } catch {
      Alert.alert('Erro', 'Não foi possível buscar farmácias próximas. Verifique sua conexão.');
    } finally {
      setBuscandoFarmacias(false);
    }
  }

  async function abrirFarmacia(farmacia) {
    const termo = `${remedioParaComprar.nome} ${remedioParaComprar.dosagem}`;
    const url = urlBuscaMedicamento(farmacia, termo);
    await WebBrowser.openBrowserAsync(url);
  }

  function getCorEstoque(quantidade) {
    if (quantidade <= 5) return '#E74C3C';
    if (quantidade <= 15) return '#F39C12';
    return '#27AE60';
  }

  function renderRemedio({ item }) {
    return (
      <View style={styles.card}>
        <View style={styles.cardInfo}>
          <Text style={styles.nomeRemedio}>{item.nome}</Text>
          <Text style={styles.dosagem}>{item.dosagem}</Text>
          <Text style={styles.horarios}>
            ⏰ {item.horarios && item.horarios.join('  |  ')}
          </Text>
          <View style={styles.estoqueContainer}>
            <Ionicons name="medical" size={16} color={getCorEstoque(item.quantidadeAtual)} />
            <Text style={[styles.estoque, { color: getCorEstoque(item.quantidadeAtual) }]}>
              {item.quantidadeAtual} comprimidos restantes
            </Text>
          </View>
          {item.quantidadeAtual <= 5 && (
            <TouchableOpacity
              style={[styles.botaoComprar, buscandoFarmacias && remedioParaComprar?.id === item.id && styles.botaoComprarBuscando]}
              onPress={() => buscarFarmacias(item)}
              disabled={buscandoFarmacias}
            >
              {buscandoFarmacias && remedioParaComprar?.id === item.id ? (
                <>
                  <ActivityIndicator size="small" color="#fff" />
                  <Text style={styles.botaoComprarTexto}>Buscando...</Text>
                </>
              ) : (
                <>
                  <Ionicons name="location-outline" size={14} color="#fff" />
                  <Text style={styles.botaoComprarTexto}>Comprar agora</Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
        <View style={styles.cardAcoes}>
          <TouchableOpacity
            style={styles.botaoEditar}
            onPress={() => navigation.navigate('EditarRemedio', { remedio: item })}
          >
            <Ionicons name="create-outline" size={22} color="#4A90D9" />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {primeiroNome ? (
        <View style={styles.saudacao}>
          <Text style={styles.saudacaoTexto}>Olá, {primeiroNome}!</Text>
          <Text style={styles.saudacaoSub}>
            {remedios.length === 0
              ? 'Toque em "Cadastrar" para adicionar seu primeiro remédio'
              : `Você tem ${remedios.length} remédio${remedios.length > 1 ? 's' : ''} cadastrado${remedios.length > 1 ? 's' : ''}`}
          </Text>
        </View>
      ) : null}

      {remedios.length === 0 ? (
        <View style={styles.vazio}>
          <Ionicons name="medkit-outline" size={80} color="#ccc" />
          <Text style={styles.vazioTexto}>Nenhum remédio cadastrado ainda</Text>
          <Text style={styles.vazioSubtexto}>
            Toque no botão + para adicionar seu primeiro remédio
          </Text>
        </View>
      ) : (
        <FlatList
          data={remedios}
          keyExtractor={item => item.id}
          renderItem={renderRemedio}
          contentContainerStyle={styles.lista}
        />
      )}

      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('CadastroRemedio')}
      >
        <Ionicons name="add" size={32} color="#fff" />
      </TouchableOpacity>

      {/* Modal de farmácias próximas */}
      <Modal
        visible={modalFarmacias}
        transparent
        animationType="slide"
        onRequestClose={() => setModalFarmacias(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setModalFarmacias(false)}
        >
          <TouchableOpacity activeOpacity={1} style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitulo}>Farmácias próximas</Text>
                {remedioParaComprar && (
                  <Text style={styles.modalSubtitulo}>
                    Buscando: {remedioParaComprar.nome} {remedioParaComprar.dosagem}
                  </Text>
                )}
              </View>
              <TouchableOpacity onPress={() => setModalFarmacias(false)}>
                <Ionicons name="close" size={24} color="#7F8C8D" />
              </TouchableOpacity>
            </View>

            <FlatList
              data={farmacias}
              keyExtractor={f => f.id}
              style={{ maxHeight: 360 }}
              ItemSeparatorComponent={() => <View style={styles.separador} />}
              renderItem={({ item: farmacia }) => (
                <TouchableOpacity style={styles.farmaciaItem} onPress={() => abrirFarmacia(farmacia)}>
                  <View style={styles.farmaciaIcone}>
                    <Ionicons name="medical-outline" size={22} color="#4A90D9" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.farmaciaNome}>{farmacia.nome}</Text>
                    <Text style={styles.farmaciaDistancia}>
                      <Ionicons name="location-outline" size={12} color="#95A5A6" /> {formatarDistancia(farmacia.distancia)} de distância
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color="#BDC3C7" />
                </TouchableOpacity>
              )}
            />
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F0F4F8',
  },
  saudacao: {
    backgroundColor: '#4A90D9',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  saudacaoTexto: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  saudacaoSub: {
    fontSize: 13,
    color: '#D6EAFF',
    marginTop: 2,
  },
  lista: {
    padding: 16,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  cardInfo: {
    flex: 1,
  },
  nomeRemedio: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2C3E50',
    marginBottom: 2,
  },
  dosagem: {
    fontSize: 14,
    color: '#7F8C8D',
    marginBottom: 6,
  },
  horarios: {
    fontSize: 13,
    color: '#4A90D9',
    marginBottom: 6,
  },
  estoqueContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  estoque: {
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 4,
  },
  botaoComprar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#E74C3C',
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 10,
    marginTop: 6,
    alignSelf: 'flex-start',
  },
  botaoComprarBuscando: {
    backgroundColor: '#BDC3C7',
  },
  botaoComprarTexto: {
    fontSize: 12,
    color: '#fff',
    fontWeight: '700',
  },

  // Modal de farmácias
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalBox: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 20,
    paddingHorizontal: 16,
    paddingBottom: 32,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  modalTitulo: {
    fontSize: 17,
    fontWeight: '700',
    color: '#2C3E50',
  },
  modalSubtitulo: {
    fontSize: 13,
    color: '#7F8C8D',
    marginTop: 2,
  },
  separador: {
    height: 1,
    backgroundColor: '#F0F4F8',
  },
  farmaciaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    gap: 12,
  },
  farmaciaIcone: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EAF3FB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  farmaciaNome: {
    fontSize: 15,
    fontWeight: '600',
    color: '#2C3E50',
  },
  farmaciaDistancia: {
    fontSize: 12,
    color: '#95A5A6',
    marginTop: 2,
  },
  cardAcoes: {
    alignItems: 'center',
    gap: 10,
  },
  botaoEditar: {
    padding: 6,
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    backgroundColor: '#4A90D9',
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#4A90D9',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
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
  vazioSubtexto: {
    fontSize: 14,
    color: '#bbb',
    marginTop: 8,
    textAlign: 'center',
  },
});
