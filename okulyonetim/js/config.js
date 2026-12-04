/*
 * Bu dosyadaki URL, publishable/anon anahtarı ve OAuth istemci kimliği tarayıcıda görünür.
 * Buraya asla Supabase service_role/secret anahtarı, Google istemci sırrı veya parola koymayın.
 */
window.APP_CONFIG = Object.freeze({
  ownerEmail: 'mektepidare@gmail.com',
  supabaseUrl: 'https://YOUR-PROJECT-REF.supabase.co',
  supabaseAnonKey: 'YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY',
  googleClientId: 'YOUR_GOOGLE_OAUTH_CLIENT_ID.apps.googleusercontent.com',
  driveFileName: 'okulyonetim-secure-v1.json'
});
