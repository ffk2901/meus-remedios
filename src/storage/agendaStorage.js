// src/storage/agendaStorage.js
// Rastreia quais remédios foram tomados em cada dia.
// Cada dia tem sua própria chave — os dados persistem indefinidamente.

import AsyncStorage from '@react-native-async-storage/async-storage';

function chaveData(data) {
  return `@membrete_agenda_${data.getFullYear()}-${data.getMonth() + 1}-${data.getDate()}`;
}

// Retorna objeto { 'id_HH:MM': true } com o que foi tomado na data
export async function getTomados(data = new Date()) {
  const dados = await AsyncStorage.getItem(chaveData(data));
  return dados ? JSON.parse(dados) : {};
}

export async function marcarTomado(remedioId, horario, data = new Date()) {
  const tomados = await getTomados(data);
  tomados[`${remedioId}_${horario}`] = true;
  await AsyncStorage.setItem(chaveData(data), JSON.stringify(tomados));
}

export async function desmarcarTomado(remedioId, horario, data = new Date()) {
  const tomados = await getTomados(data);
  delete tomados[`${remedioId}_${horario}`];
  await AsyncStorage.setItem(chaveData(data), JSON.stringify(tomados));
}

// Retorna { dia: true/false } para cada dia do mês.
// true = todos os remédios esperados foram tomados naquele dia.
// mes é 1-indexado (1–12).
export async function getStatusMes(ano, mes, totalEsperado) {
  const diasNoMes = new Date(ano, mes, 0).getDate();
  const status = {};
  for (let dia = 1; dia <= diasNoMes; dia++) {
    const chave = `@membrete_agenda_${ano}-${mes}-${dia}`;
    const dados = await AsyncStorage.getItem(chave);
    if (dados && totalEsperado > 0) {
      const tomados = JSON.parse(dados);
      status[dia] = Object.keys(tomados).length >= totalEsperado;
    }
  }
  return status;
}
