# 💊 MedLembrete

App mobile para organizar e lembrar de tomar medicamentos diários.

---

## Funcionalidades

- ✅ Cadastro de remédios com nome, dosagem e horários
- ✅ Controle de estoque (desconta ao confirmar tomada)
- ✅ Alerta quando restar 5 ou menos comprimidos
- ✅ Notificações diárias nos horários cadastrados
- ✅ Dados salvos localmente no celular (sem precisar de internet)

---

## Como rodar o projeto

### Pré-requisitos

- Node.js instalado (https://nodejs.org)
- Expo CLI: `npm install -g expo-cli`
- App **Expo Go** no seu celular (disponível na App Store e Google Play)

### Passo a passo

1. Abra o terminal na pasta do projeto
2. Instale as dependências:
   ```
   npm install
   ```
3. Inicie o projeto:
   ```
   npx expo start
   ```
4. Escaneie o QR code com o app Expo Go no seu celular

---

## Estrutura de pastas

```
MedLembrete/
├── App.js                        → Ponto de entrada do app
├── app.json                      → Configurações do Expo
├── package.json                  → Dependências do projeto
└── src/
    ├── screens/
    │   ├── HomeScreen.js         → Tela inicial com lista de remédios
    │   └── CadastroRemedioScreen.js → Tela para cadastrar/editar remédio
    ├── navigation/
    │   └── AppNavigator.js       → Configuração das telas e navegação
    ├── storage/
    │   └── remediosStorage.js    → Salvar/carregar dados no celular
    └── utils/
        └── notificacoes.js       → Agendar e cancelar notificações
```

---

## Próximas melhorias sugeridas

- Tela de histórico de tomadas
- Foto da cartela do remédio
- Compartilhar lista com familiar/cuidador
- Backup na nuvem
