// src/storage/remediosStorage.js
// Este arquivo cuida de salvar e carregar os dados dos remédios
// no armazenamento local do celular usando AsyncStorage.

import AsyncStorage from '@react-native-async-storage/async-storage';

const CHAVE_REMEDIOS = '@MedLembrete:remedios';

// Busca todos os remédios salvos
export async function getRemedios() {
  try {
    const dados = await AsyncStorage.getItem(CHAVE_REMEDIOS);
    return dados ? JSON.parse(dados) : [];
  } catch (erro) {
    console.error('Erro ao carregar remédios:', erro);
    return [];
  }
}

// Salva a lista completa de remédios
export async function salvarRemedios(remedios) {
  try {
    await AsyncStorage.setItem(CHAVE_REMEDIOS, JSON.stringify(remedios));
  } catch (erro) {
    console.error('Erro ao salvar remédios:', erro);
  }
}

// Adiciona um novo remédio
export async function adicionarRemedio(novoRemedio) {
  const remedios = await getRemedios();
  remedios.push(novoRemedio);
  await salvarRemedios(remedios);
}

// Atualiza um remédio existente (pelo id)
export async function atualizarRemedio(remedioAtualizado) {
  const remedios = await getRemedios();
  const index = remedios.findIndex(r => r.id === remedioAtualizado.id);
  if (index !== -1) {
    remedios[index] = remedioAtualizado;
    await salvarRemedios(remedios);
  }
}

// Remove um remédio pelo id
export async function removerRemedio(id) {
  const remedios = await getRemedios();
  const novosRemedios = remedios.filter(r => r.id !== id);
  await salvarRemedios(novosRemedios);
}

// Desconta 1 comprimido do estoque de um remédio
export async function registrarTomada(id) {
  const remedios = await getRemedios();
  const index = remedios.findIndex(r => r.id === id);
  if (index !== -1 && remedios[index].quantidadeAtual > 0) {
    remedios[index].quantidadeAtual -= 1;
    await salvarRemedios(remedios);
    return remedios[index]; // retorna o remédio atualizado
  }
  return null;
}
