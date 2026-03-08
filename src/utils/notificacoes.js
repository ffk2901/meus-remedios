// src/utils/notificacoes.js
// Este arquivo cuida de tudo relacionado a notificações:
// pedir permissão, agendar lembretes e cancelá-los.

import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';

// Configura como as notificações aparecem enquanto o app está aberto
// (guard para Expo Go SDK 53+ que removeu push remoto)
try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
} catch (_) {}

// Pede permissão ao usuário para enviar notificações
export async function pedirPermissaoNotificacao() {
  if (!Device.isDevice) {
    alert('Notificações só funcionam em dispositivos físicos.');
    return false;
  }

  const { status: statusAtual } = await Notifications.getPermissionsAsync();
  let statusFinal = statusAtual;

  if (statusAtual !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    statusFinal = status;
  }

  return statusFinal === 'granted';
}

// Agenda uma notificação diária para um remédio
// horario é uma string no formato "HH:MM", ex: "08:00"
export async function agendarNotificacao(remedio, horario) {
  const [hora, minuto] = horario.split(':').map(Number);

  const id = await Notifications.scheduleNotificationAsync({
    content: {
      title: `💊 Hora do remédio!`,
      body: `Tome ${remedio.nome} - ${remedio.dosagem}`,
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: hora,
      minute: minuto,
    },
  });

  return id; // retorna o id da notificação para poder cancelar depois
}

// Cancela uma notificação agendada pelo seu id
export async function cancelarNotificacao(notificacaoId) {
  await Notifications.cancelScheduledNotificationAsync(notificacaoId);
}

// Cancela todas as notificações de um remédio
export async function cancelarTodasNotificacoes(remedio) {
  if (remedio.notificacaoIds && remedio.notificacaoIds.length > 0) {
    for (const id of remedio.notificacaoIds) {
      await cancelarNotificacao(id);
    }
  }
}
