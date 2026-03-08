// src/navigation/AppNavigator.js
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, Platform, StatusBar } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import SplashIntroScreen from '../screens/SplashIntroScreen';
import HomeScreen from '../screens/HomeScreen';
import CadastroRemedioScreen from '../screens/CadastroRemedioScreen';
import CadastroUsuarioScreen from '../screens/CadastroUsuarioScreen';
import AgendaScreen from '../screens/AgendaScreen';

const Stack = createNativeStackNavigator();

// Altura do dropdown: logo abaixo do header
const MENU_TOP = (StatusBar.currentHeight || 24) + (Platform.OS === 'ios' ? 44 : 56);

// ── Botão hambúrguer + dropdown ───────────────────────
function HamburgerMenu({ navigation }) {
  const [aberto, setAberto] = useState(false);

  function navegar(tela) {
    setAberto(false);
    navigation.navigate(tela);
  }

  const itens = [
    { tela: 'Home',            icone: 'medkit-outline',       label: 'Meus Remédios'    },
    { tela: 'Agenda',          icone: 'calendar-outline',     label: 'Minha Agenda'     },
    { tela: 'CadastroRemedio', icone: 'add-circle-outline',   label: 'Cadastrar Remédio' },
    { tela: 'Perfil',          icone: 'person-outline',       label: 'Meu Perfil'       },
  ];

  return (
    <>
      <TouchableOpacity onPress={() => setAberto(true)} style={styles.hamburguerBtn}>
        <Ionicons name="menu" size={28} color="#fff" />
      </TouchableOpacity>

      <Modal
        transparent
        visible={aberto}
        onRequestClose={() => setAberto(false)}
        animationType="fade"
      >
        {/* Área clicável fora do menu fecha o dropdown */}
        <TouchableOpacity
          style={styles.overlay}
          onPress={() => setAberto(false)}
          activeOpacity={1}
        >
          <View style={[styles.dropdown, { top: MENU_TOP }]}>
            {itens.map((item, idx) => (
              <TouchableOpacity
                key={item.tela}
                style={[styles.menuItem, idx === itens.length - 1 && { borderBottomWidth: 0 }]}
                onPress={() => navegar(item.tela)}
              >
                <Ionicons name={item.icone} size={20} color="#4A90D9" />
                <Text style={styles.menuItemTexto}>{item.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

// ── Navegador raiz ────────────────────────────────────
export default function AppNavigator() {
  const headerOpts = {
    headerStyle: { backgroundColor: '#4A90D9' },
    headerTintColor: '#fff',
    headerTitleStyle: { fontWeight: 'bold', fontSize: 18 },
  };

  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName="Intro"
        screenOptions={({ navigation }) => ({
          ...headerOpts,
          headerRight: () => <HamburgerMenu navigation={navigation} />,
        })}
      >
        {/* Tela de entrada com logo */}
        <Stack.Screen
          name="Intro"
          component={SplashIntroScreen}
          options={{ headerShown: false }}
        />

        {/* Primeiro acesso — sem hambúrguer */}
        <Stack.Screen
          name="CadastroUsuario"
          component={CadastroUsuarioScreen}
          options={{ title: 'Meu Perfil', headerBackVisible: false, headerRight: null }}
        />

        {/* Telas principais — com hambúrguer */}
        <Stack.Screen
          name="Home"
          component={HomeScreen}
          options={{ title: '💊 Meus Remédios' }}
        />
        <Stack.Screen
          name="CadastroRemedio"
          component={CadastroRemedioScreen}
          options={{ title: 'Novo Remédio' }}
        />
        <Stack.Screen
          name="EditarRemedio"
          component={CadastroRemedioScreen}
          options={{ title: 'Editar Remédio' }}
        />
        <Stack.Screen
          name="Agenda"
          component={AgendaScreen}
          options={{ title: 'Minha Agenda' }}
        />
        <Stack.Screen
          name="Perfil"
          component={CadastroUsuarioScreen}
          initialParams={{ modoEdicao: true }}
          options={{ title: 'Meu Perfil' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

// ── Estilos do menu ───────────────────────────────────
const styles = StyleSheet.create({
  hamburguerBtn: {
    marginRight: 6,
    padding: 2,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  dropdown: {
    position: 'absolute',
    right: 0,
    backgroundColor: '#fff',
    borderBottomLeftRadius: 14,
    borderTopLeftRadius: 0,
    minWidth: 210,
    paddingVertical: 4,
    shadowColor: '#000',
    shadowOffset: { width: -2, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 10,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    paddingHorizontal: 20,
    gap: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F4F8',
  },
  menuItemTexto: {
    fontSize: 15,
    color: '#2C3E50',
    fontWeight: '500',
  },
});
