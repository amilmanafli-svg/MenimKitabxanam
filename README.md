# Mənim Klassik Kitabxanam

Node.js 22+ və PostgreSQL (yayım üçün) / SQLite (kompüterdə yerli işləmək üçün).

## Yerli işə salma
    npm ci
    node server.js        # http://localhost:3000 (məlumat: data/library.sqlite)
İlk dəfə "Sahib girişi" düyməsini basıb parol yaradın.

## İnternetdə yayımlama (Render + Neon, pulsuz)
1. Bu qovluğu GitHub-da yeni repoya yükləyin (`node_modules` və `data` yüklənməməlidir, `.gitignore` bunu edir).
2. https://neon.tech → pulsuz hesab → yeni layihə → "Connection string" kopyalayın (`postgres://...`).
3. https://render.com → New → Blueprint (və ya Web Service) → GitHub reponuzu seçin.
4. Environment dəyişənləri:
   - `DATABASE_URL` = Neon connection string
   - `OWNER_PASSWORD` = öz güclü parolunuz (təyin etməsəniz, ilk girişdə parolu saytda yaradırsınız)
   - `NODE_ENV` = production
5. Deploy bitəndə Render ünvan verir: `https://....onrender.com` — bu, hamıya açıq linkdir.
6. Ünvanı açıb "Sahib girişi" ilə daxil olun; kitabları əlavə edin.

Qeyd: Render pulsuz planı 15 dəq. boş qalanda yatır, ilk açılış ~30 san. çəkə bilər. Məlumatlar Neon bazasında qalır, itmir.
Mütəmadi olaraq Parametrlər → "Ehtiyat nüsxəni endir" ilə ehtiyat saxlayın.

## Testlər
    npm test
