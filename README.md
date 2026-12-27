# Mənim Klassik Kitabxanam

Şəxsi rəqəmsal kitabxana. Linki olan hər kəs kitablara və sitatlara baxa bilər, dəyişiklik edə bilən yalnız sahibdir (parolla).

---

## 1. Kompüterdə işə salmaq (ən asan yol)

Əvvəlcə **Node.js 22 və ya daha yeni** versiyanı quraşdırın: https://nodejs.org (LTS düyməsi). Bu, yalnız bir dəfə lazımdır.

### Windows
1. Zipi açın (sağ klik → **Extract All**).
2. Qovluqda **`start.bat`** faylına iki dəfə klik edin.
3. İlk dəfə paketlər qurulur (internet lazımdır), sonra brauzer özü açılır.

### Mac
1. Zipi açın.
2. **`start.command`** faylına iki dəfə klik edin. (İlk dəfə icazə soruşsa: sağ klik → Open.)

### Linux
```
bash start.sh
```

### Əl ilə (hər sistemdə)
```
npm ci
node server.js
```
Sonra brauzerdə `http://localhost:3000` açın.

### Parol
İlk dəfə saytda **qıfıl ikonuna** basın və öz sahib parolunuzu yaradın (ən azı 8 simvol). Bundan sonra kitab əlavə edə bilərsiniz.

### Telefondan baxmaq (eyni Wi-Fi)
Server başlayanda terminalda `Telefondan (eyni Wi-Fi): http://192.168.x.x:3000` sətri çıxır. Həmin ünvanı telefonun brauzerində açın. Kompüter açıq olmalıdır.

### Məlumatlar harada saxlanır?
`data/library.sqlite` faylında. Serveri və ya brauzeri bağlasanız da itmir. Bu qovluğu vaxtaşırı kopyalayın və ya saytda **Parametrlər → Ehtiyat nüsxəni endir** düyməsini istifadə edin.

### Problemlər
| Problem | Həll |
|---|---|
| "Node.js tapılmadı" | https://nodejs.org saytından quraşdırın, faylı yenidən açın. |
| "Node.js köhnədir" | Node 22 və ya daha yeni versiya quraşdırın. |
| "port istifadədədir" (EADDRINUSE) | Başqa pəncərədə sayt açıqdır. Onu bağlayın və ya `PORT=3001` ilə başladın. |
| Parolu unutdum | `node scripts/reset-password.js` yazın və yeni parol daxil edin. |

---

## 2. İnternetdə yayımlamaq (Render + Neon, pulsuz)

> Netlify bu layihə üçün uyğun deyil: layihənin işləyən serveri və bazası var.

1. **Neon** (verilənlər bazası): https://neon.tech → hesab → yeni layihə → **Connection string** (`postgres://...`) kopyalayın.
2. Bu qovluğu GitHub-da repoya yükləyin (`node_modules` və `data` yüklənməməlidir, `.gitignore` bunu edir).
3. **Render**: https://render.com → GitHub ilə daxil olun → **New → Blueprint** → reponu seçin.
4. Render-də bu dəyişənləri yazın:
   - `DATABASE_URL` = Neon sətri
   - `OWNER_PASSWORD` = öz güclü parolunuz (**mütləq**)
5. Deploy bitəndə Render `https://....onrender.com` ünvanı verir. Bu, hamıya açıq daimi linkdir.
6. Linki gizli pəncərədə açın (sahib düymələri görünməməlidir). Sonra öz parolunuzla daxil olub kitab əlavə edin.

**Təhlükəsizlik:** İstehsalatda `OWNER_PASSWORD` və ya `SETUP_TOKEN` təyin edilməyibsə, sayt heç kimə parol yaratmağa icazə vermir. Beləliklə, linki ilk açan şəxs sahib ola bilməz.

Qeyd: Render pulsuz planı 15 dəqiqə boş qalanda yatır, ilk açılış ~30 saniyə çəkə bilər. Məlumatlar Neon bazasında qalır.

### Parolu sıfırlamaq (yayımlanmış sayt)
Kompüterdə layihə qovluğunda:
```
DATABASE_URL="postgres://..." node scripts/reset-password.js
```
(Render-də `OWNER_PASSWORD` təyin olunubsa, parolu Render-də dəyişin: server həmin dəyişəni istifadə edir.)

---

## 3. Testlər
```
npm test
```
`DATABASE_URL` təyin edilərsə, testlər PostgreSQL üzərində işləyir.
