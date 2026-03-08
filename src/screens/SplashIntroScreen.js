// src/screens/SplashIntroScreen.js
// Tela de entrada com logo animado — aparece antes da Agenda.

import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getUsuario } from '../storage/usuarioStorage';

export default function SplashIntroScreen({ navigation }) {
  const logoScale   = useRef(new Animated.Value(0.4)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const textSlide   = useRef(new Animated.Value(24)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const screen      = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // 1) Logo entra com mola
    Animated.parallel([
      Animated.spring(logoScale, {
        toValue: 1,
        tension: 70,
        friction: 7,
        useNativeDriver: true,
      }),
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 450,
        useNativeDriver: true,
      }),
    ]).start(() => {
      // 2) Texto sobe suavemente
      Animated.parallel([
        Animated.timing(textOpacity, {
          toValue: 1,
          duration: 380,
          useNativeDriver: true,
        }),
        Animated.timing(textSlide, {
          toValue: 0,
          duration: 380,
          useNativeDriver: true,
        }),
      ]).start();
    });

    // 3) Após 2,6 s faz fade-out e navega
    const timer = setTimeout(async () => {
      const usuario = await getUsuario();
      Animated.timing(screen, {
        toValue: 0,
        duration: 320,
        useNativeDriver: true,
      }).start(() => {
        navigation.replace(usuario ? 'Agenda' : 'CadastroUsuario');
      });
    }, 2600);

    return () => clearTimeout(timer);
  }, []);

  return (
    <Animated.View style={[styles.container, { opacity: screen }]}>
      <StatusBar barStyle="light-content" backgroundColor="#4A90D9" />

      {/* ── Logo ── */}
      <Animated.View style={[
        styles.logoWrapper,
        { opacity: logoOpacity, transform: [{ scale: logoScale }] },
      ]}>
        {/* Anel externo decorativo */}
        <View style={styles.ring} />

        {/* Caixa principal do logo */}
        <View style={styles.logoBox}>
          {/* Cruz médica */}
          <View style={styles.crossH} />
          <View style={styles.crossV} />

          {/* Pílula decorativa no canto inferior direito */}
          <View style={styles.pillBadge}>
            <View style={[styles.pillHalf, styles.pillLeft]} />
            <View style={[styles.pillHalf, styles.pillRight]} />
          </View>

          {/* Coração pequeno no canto superior direito */}
          <View style={styles.heartBadge}>
            <Ionicons name="heart" size={13} color="#E74C3C" />
          </View>
        </View>
      </Animated.View>

      {/* ── Texto ── */}
      <Animated.View style={{
        opacity: textOpacity,
        transform: [{ translateY: textSlide }],
        alignItems: 'center',
      }}>
        <Text style={styles.appName}>Meus Remédios</Text>
        <Text style={styles.tagline}>Cuidando da sua saúde</Text>
      </Animated.View>
    </Animated.View>
  );
}

const BLUE = '#4A90D9';
const BOX  = 120;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BLUE,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 28,
  },

  // ── Logo ──────────────────────────────────────────────
  logoWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    width: BOX + 28,
    height: BOX + 28,
    borderRadius: (BOX + 28) / 2,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  logoBox: {
    width: BOX,
    height: BOX,
    borderRadius: 28,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 12,
  },

  // Cruz médica
  crossH: {
    position: 'absolute',
    width: 50,
    height: 14,
    borderRadius: 7,
    backgroundColor: BLUE,
  },
  crossV: {
    position: 'absolute',
    width: 14,
    height: 50,
    borderRadius: 7,
    backgroundColor: BLUE,
  },

  // Pílula no canto inferior direito
  pillBadge: {
    position: 'absolute',
    bottom: 14,
    right: 12,
    flexDirection: 'row',
    width: 26,
    height: 12,
    borderRadius: 6,
    overflow: 'hidden',
    transform: [{ rotate: '-35deg' }],
  },
  pillHalf: {
    flex: 1,
    height: '100%',
  },
  pillLeft: {
    backgroundColor: BLUE,
  },
  pillRight: {
    backgroundColor: 'rgba(74,144,217,0.4)',
  },

  // Coração no canto superior direito
  heartBadge: {
    position: 'absolute',
    top: 11,
    right: 12,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#EAF3FB',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // ── Texto ─────────────────────────────────────────────
  appName: {
    fontSize: 30,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: 0.4,
  },
  tagline: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.75)',
    marginTop: 6,
    letterSpacing: 0.3,
  },
});
