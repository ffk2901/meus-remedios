// App.js
// Ponto de entrada do aplicativo MedLembrete.
// Aqui iniciamos as notificações e carregamos o navegador de telas.

import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import AppNavigator from './src/navigation/AppNavigator';

export default function App() {
  useEffect(() => {
    // Listener para toque em notificação
    // (guard para Expo Go SDK 53+ que removeu push remoto)
    let subscription;
    try {
      subscription = Notifications.addNotificationResponseReceivedListener(response => {
        console.log('Notificação tocada:', response);
      });
    } catch (_) {}

    return () => subscription?.remove();
  }, []);

  return (
    <>
      <StatusBar style="light" backgroundColor="#4A90D9" />
      <AppNavigator />
    </>
  );
}
