// src/storage/usuarioStorage.js
import AsyncStorage from '@react-native-async-storage/async-storage';

const CHAVE = '@membrete_usuario';

export async function salvarUsuario(usuario) {
  await AsyncStorage.setItem(CHAVE, JSON.stringify(usuario));
}

export async function getUsuario() {
  const dados = await AsyncStorage.getItem(CHAVE);
  return dados ? JSON.parse(dados) : null;
}

export async function removerUsuario() {
  await AsyncStorage.removeItem(CHAVE);
}
