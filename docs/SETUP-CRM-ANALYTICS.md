# Activación de CRM, Analítica (GA4) y Search Console — `lasantasofia.com`

Todo el código del sitio (`index.html`) ya está conectado y listo. Solo faltan 3 activaciones en tus cuentas de Google (toma ~5 minutos en total, costo **$0/mes**):

---

## 1. Activar el webhook del CRM (Google Apps Script)
1. Abre el Sheet **[La Santa Sofía — Estrategia Digital & CRM](https://docs.google.com/spreadsheets/d/10L7QMYafRtJWZtArSDG4yytJdOfN2QvopTQReQ4sAsI/edit)**.
2. Ve a **Extensiones → Apps Script**.
3. Borra el código vacío y pega completo el archivo `docs/crm-apps-script.gs`. Guarda (`Cmd+S`).
4. *(Opcional recomendado)* Ejecuta la función `testLeadSubmission` desde el editor para autorizar permisos y verificar que se agrega la fila en `CRM Contactos` y llega el correo a `santasofiayoga@gmail.com`.
5. Haz clic en **Implementar → Nueva implementación**:
   - Tipo: **Aplicación web**
   - Ejecutar como: **Yo (`leonvelazquez@gmail.com`)**
   - Quién tiene acceso: **Cualquier persona**
6. Copia la URL resultante (`https://script.google.com/macros/s/.../exec`) y pégala en `SITE_CONFIG.crmWebhookUrl` dentro de `index.html`.

---

## 2. Activar Google Analytics 4 (GA4)
1. Entra a [analytics.google.com](https://analytics.google.com/) → **Administrar → Crear → Propiedad** (`La Santa Sofía`).
2. Crea un flujo web para `https://lasantasofia.com` y copia el **ID de medición** (`G-XXXXXXXXXX`).
3. Pega ese ID en `SITE_CONFIG.ga4MeasurementId` dentro de `index.html`.
4. **Eventos ya instrumentados automáticamente en el sitio:**
   - `generate_lead` (marcar como *Evento clave / Conversión* en GA4)
   - `form_submit_b2c` y `form_submit_b2b`
   - `whatsapp_click` (incluye ubicación: `mobile_sticky`, `contact_section`, `dossier_modal`, `b2c_confirm`, `b2b_confirm`)
   - `email_click`, `service_cta_click`, `audience_tab_click`, `dossier_open`, `dossier_print`, `language_switch`, `faq_expand`

*(Para probar eventos localmente o en producción sin ensuciar reportes, abre `https://lasantasofia.com/?debug_analytics=1` y revisa la consola del navegador).*

---

## 3. Activar Google Search Console (SEO local)
1. Entra a [search.google.com/search-console](https://search.google.com/search-console) → **Agregar propiedad**.
2. Elige **Dominio** (`lasantasofia.com`) y agrega el registro **TXT** en el DNS de tu dominio *(o elige **Prefijo de URL** `https://lasantasofia.com/` y pega la etiqueta `<meta name="google-site-verification" ...>` en `<head>` de `index.html`)*.
3. Una vez verificado, ve a **Sitemaps** y envía: `https://lasantasofia.com/sitemap.xml` (ya existe y declara `hreflang` EN/ES).

---

## 4. Enlaces con UTM recomendados (para atribución automática en CRM y GA4)
- **Bio de Instagram (`@la.santa.sofia`):** `https://lasantasofia.com/?utm_source=instagram&utm_medium=bio`
- **Google Business Profile (Akumal):** `https://lasantasofia.com/?utm_source=google_business&utm_medium=organic`
- **Partner Card / QR B2B:** `https://lasantasofia.com/?utm_source=partner_card&utm_medium=b2b#partners`
