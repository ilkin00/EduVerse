// Not: Eski sürümdeki react-native-dotenv eklentisi kaldırıldı. Sunucu adresi artık
// uygulama içinden (Giriş ekranı > Sunucu) ayarlanır; .env dosyasına gerek yok.
module.exports = function (api) {
  api.cache(true);
  return { presets: ['babel-preset-expo'] };
};
