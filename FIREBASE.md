# Ligar o online (grátis, plano Spark)

1. Entre em https://console.firebase.google.com e crie um projeto.
2. **Authentication > Sign-in method**: ative **Google**.
3. **Authentication > Settings > Authorized domains**: adicione `pvalente222.github.io`.
4. **Realtime Database > Create database**. Na aba **Rules**, cole o conteúdo de `database.rules.json` e publique.
5. **Configurações do projeto > Seus apps > Web (</>)**: registre um app e copie o `firebaseConfig`.
6. No GitHub, edite `firebase-config.js`: troque `null` pela configuração. Ela precisa ter `databaseURL`.

Para moderar, apague mensagens direto no Realtime Database.
