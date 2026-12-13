/**
 * La Santa Sofía — CRM & Email Lead Webhook (Google Apps Script, $0/mes)
 *
 * Conectado al Google Sheet: "La Santa Sofía — Estrategia Digital & CRM"
 * ID: 10L7QMYafRtJWZtArSDG4yytJdOfN2QvopTQReQ4sAsI
 *
 * Cómo desplegar (1 minuto):
 * 1. Abre el Google Sheet -> Extensiones -> Apps Script.
 * 2. Reemplaza el contenido de Código.gs con este archivo y guarda (Cmd+S).
 * 3. Haz clic en Implementar -> Nueva implementación -> Aplicación web.
 *    - Ejecutar como: Yo (leonvelazquez@gmail.com)
 *    - Quién tiene acceso: Cualquier persona
 * 4. Autoriza permisos y copia la URL de la aplicación web (termina en /exec).
 * 5. Pega esa URL en SITE_CONFIG.crmWebhookUrl dentro de index.html.
 *
 * Configurar acuse automático desde sofia@lasantasofia.com (Resend, $0/mes):
 * 1. Crea cuenta gratis en https://resend.com y verifica el dominio lasantasofia.com (DNS).
 * 2. Crea una API Key en Resend (solo permiso "Sending access").
 * 3. En Apps Script -> Configuración del proyecto (engrane) -> Propiedades de la secuencia de comandos:
 *    - Propiedad: RESEND_API_KEY
 *    - Valor: re_xxxxxxxxxxxx
 * 4. Guarda y publica una nueva versión en Implementar -> Administrar implementaciones.
 */

const CONFIG = {
  SHEET_NAME: 'CRM Contactos',
  TIMEZONE: 'America/Cancun',
  NOTIFY_TO: 'santasofiayoga@gmail.com',
  NOTIFY_CC: 'leonvelazquez@gmail.com', // Deja '' si no quieres copia
  PUBLIC_EMAIL: 'sofia@lasantasofia.com',
  RESEND_FROM: 'Sofía · Santa Sofía® <sofia@lasantasofia.com>',
  WHATSAPP_URL: 'https://wa.me/529848762652',
  SPREADSHEET_ID: '10L7QMYafRtJWZtArSDG4yytJdOfN2QvopTQReQ4sAsI',
  BRAND_NAME: 'Santa Sofía®'
};

/**
 * Recibe POST desde #b2cForm y #b2bForm en lasantasofia.com
 */
function doPost(e) {
  try {
    const data = parsePayload_(e);

    // Filtro anti-spam silencioso (honeypot)
    if (data._hp && String(data._hp).trim() !== '') {
      return jsonResponse_({ ok: true, ignored: true });
    }

    const now = new Date();
    const fecha = Utilities.formatDate(now, CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm');
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const proximoSeguimiento = Utilities.formatDate(tomorrow, CONFIG.TIMEZONE, 'yyyy-MM-dd');

    const tipo = (data.leadType || 'B2C').toUpperCase() === 'B2B' ? 'B2B' : 'B2C';
    const lang = (data.language || 'EN').toUpperCase();

    let nombre = '';
    let contacto = '';
    let servicio = '';
    let fechaEstimada = '';
    let origen = tipo === 'B2B' ? 'Web B2B' : 'Web B2C';
    let empresa = '';
    let replyToEmail = '';

    if (tipo === 'B2C') {
      const parsed = splitB2CContact_(data.contact || '');
      nombre = parsed.name || 'Prospecto Web';
      contacto = parsed.contact || String(data.contact || '').trim();
      servicio = normalizeService_(data.service || '');
      fechaEstimada = String(data.estimatedDate || 'Flexible').trim();
      replyToEmail = extractEmail_(data.contact || '');
    } else {
      nombre = String(data.name || '').trim();
      empresa = String(data.company || '').trim();
      const email = String(data.email || '').trim();
      const wa = String(data.whatsapp || '').trim();
      contacto = [email, wa].filter(Boolean).join(' · ');
      servicio = normalizeService_(data.partnershipType || 'B2B Partner');
      fechaEstimada = '';
      replyToEmail = extractEmail_(email);
    }

    const notasParts = ['Idioma: ' + lang];
    if (data.utmSource || data.utmMedium || data.utmCampaign) {
      const utm = [data.utmSource, data.utmMedium, data.utmCampaign].filter(Boolean).join(' / ');
      notasParts.push('UTM: ' + utm);
    }
    if (data.pageUrl) {
      notasParts.push('URL: ' + data.pageUrl);
    }
    const notas = notasParts.join(' | ');

    // 1. Guardar fila en Google Sheets (CRM Contactos: columnas A..K)
    const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    const sheet = ss.getSheetByName(CONFIG.SHEET_NAME);
    if (!sheet) {
      throw new Error('No se encontró la pestaña: ' + CONFIG.SHEET_NAME);
    }

    // Escribir en la primera fila realmente vacía de la columna A
    // (evita que sheet.appendRow salte a la fila 1001 por el ARRAYFORMULA en L1)
    const nextRow = getNextEmptyRowInColA_(sheet);
    const rowValues = [
      fecha,              // A: Fecha
      tipo,               // B: Tipo (B2C / B2B)
      nombre,             // C: Nombre
      contacto,           // D: Contacto (WhatsApp / Email)
      servicio,           // E: Servicio / Interés
      fechaEstimada,      // F: Fecha estimada
      'Nuevo',            // G: Estado
      proximoSeguimiento, // H: Próximo seguimiento (24h)
      notas,              // I: Notas
      origen,             // J: Origen
      empresa             // K: Empresa / Villa (B2B)
    ];
    sheet.getRange(nextRow, 1, 1, rowValues.length).setValues([rowValues]);

    // 2. Enviar correo de notificación a Sofía (santasofiayoga@gmail.com)
    const leadData = {
      fecha: fecha,
      tipo: tipo,
      nombre: nombre,
      contacto: contacto,
      servicio: servicio,
      fechaEstimada: fechaEstimada,
      empresa: empresa,
      notas: notas,
      lang: lang,
      replyToEmail: replyToEmail
    };
    sendLeadEmail_(leadData);

    // 3. Enviar acuse de recibo inmediato al prospecto vía Resend (sofia@lasantasofia.com)
    let autoReplySent = false;
    if (replyToEmail) {
      try {
        autoReplySent = sendProspectAutoReply_(leadData);
      } catch (autoErr) {
        Logger.log('Auto-reply error: ' + String(autoErr));
      }
    }

    return jsonResponse_({ ok: true, leadType: tipo, savedAt: fecha, autoReplySent: autoReplySent });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

/**
 * Permite verificar rápidamente en el navegador que el endpoint está activo.
 */
function doGet() {
  return jsonResponse_({
    ok: true,
    service: 'La Santa Sofía CRM Webhook',
    status: 'ready'
  });
}

/**
 * Ejecuta esta función desde el editor de Apps Script para probar
 * la escritura en CRM Contactos y el envío de correo a santasofiayoga@gmail.com.
 */
function testLeadSubmission() {
  const mockEvent = {
    postData: {
      contents: JSON.stringify({
        leadType: 'B2C',
        service: 'Mayan / Symbolic Wedding',
        estimatedDate: '2026-11-14',
        contact: 'Prueba Sistema · test@example.com',
        language: 'ES',
        utmSource: 'test_script',
        pageUrl: 'https://lasantasofia.com/'
      })
    }
  };
  const result = doPost(mockEvent);
  Logger.log(result.getContent());
}

// --- Helpers internos ---

function getNextEmptyRowInColA_(sheet) {
  const colA = sheet.getRange('A1:A' + sheet.getMaxRows()).getValues();
  for (let i = 1; i < colA.length; i++) {
    if (String(colA[i][0] || '').trim() === '') {
      return i + 1;
    }
  }
  return sheet.getMaxRows() + 1;
}

function parsePayload_(e) {
  if (e && e.postData && e.postData.contents) {
    try {
      return JSON.parse(e.postData.contents);
    } catch (_) {
      // Fallback a parámetros de formulario si no es JSON
    }
  }
  return (e && e.parameter) ? e.parameter : {};
}

function splitB2CContact_(raw) {
  const text = String(raw || '').trim();
  if (!text) return { name: '', contact: '' };

  // Si viene separado por "·", "|", " - " o ","
  const sepMatch = text.split(/\s*[·|,]\s*|\s+-\s+/);
  if (sepMatch.length >= 2) {
    return {
      name: sepMatch[0].trim(),
      contact: sepMatch.slice(1).join(' · ').trim()
    };
  }

  // Si contiene un correo incrustado después del nombre
  const email = extractEmail_(text);
  if (email && text.length > email.length + 1) {
    const possibleName = text.replace(email, '').replace(/[<>()\-·,:]/g, '').trim();
    if (possibleName) {
      return { name: possibleName, contact: email };
    }
  }

  return { name: '', contact: text };
}

function extractEmail_(str) {
  const match = String(str || '').match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return match ? match[0] : '';
}

function normalizeService_(val) {
  const s = String(val || '').trim();
  const lower = s.toLowerCase();
  if (lower.indexOf('wedding') !== -1 && lower.indexOf('planner') === -1) return 'Mayan Wedding';
  if (lower.indexOf('proposal') !== -1) return 'Surprise Proposal';
  if (lower.indexOf('yoga') !== -1) return 'In-Villa Yoga';
  if (lower.indexOf('planner') !== -1) return 'B2B Wedding Planner';
  if (lower.indexOf('villa') !== -1 || lower.indexOf('hotel') !== -1) return 'B2B Villa / Hotel';
  return s || 'Consulta General';
}

function sendLeadEmail_(lead) {
  const sheetUrl = 'https://docs.google.com/spreadsheets/d/' + CONFIG.SPREADSHEET_ID + '/edit';
  const badge = lead.tipo === 'B2B' ? '🤝 NUEVO ALIADO B2B' : '✨ NUEVA CONSULTA B2C';
  const subject = badge + ' — ' + lead.servicio + (lead.empresa ? ' (' + lead.empresa + ')' : (lead.fechaEstimada ? ' (' + lead.fechaEstimada + ')' : ''));

  const plainBody = [
    badge + ' en lasantasofia.com',
    '----------------------------------------',
    'Fecha: ' + lead.fecha,
    'Tipo: ' + lead.tipo,
    'Nombre: ' + lead.nombre,
    lead.empresa ? 'Empresa / Villa: ' + lead.empresa : null,
    'Contacto: ' + lead.contacto,
    'Servicio / Interés: ' + lead.servicio,
    lead.fechaEstimada ? 'Fecha estimada: ' + lead.fechaEstimada : null,
    'Idioma del visitante: ' + lead.lang,
    'Notas: ' + lead.notas,
    '',
    'Abrir CRM en Google Sheets: ' + sheetUrl
  ].filter(Boolean).join('\n');

  const htmlBody =
    '<div style="font-family: -apple-system, BlinkMacSystemFont, sans-serif; color: #142222; max-width: 560px;">' +
    '  <div style="background: #1A4B4B; color: #F7F5F0; padding: 18px 22px; border-radius: 6px 6px 0 0;">' +
    '    <div style="font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; opacity: 0.85;">' + CONFIG.BRAND_NAME + ' · CRM Web</div>' +
    '    <h2 style="margin: 6px 0 0; font-size: 20px;">' + escapeHtml_(badge) + '</h2>' +
    '  </div>' +
    '  <div style="border: 1px solid #E2DDD3; border-top: 0; padding: 20px 22px; background: #FFFFFF; border-radius: 0 0 6px 6px;">' +
    '    <table style="width: 100%; border-collapse: collapse; font-size: 14px;">' +
    rowHtml_('Fecha', lead.fecha) +
    rowHtml_('Tipo', lead.tipo) +
    rowHtml_('Nombre', lead.nombre) +
    (lead.empresa ? rowHtml_('Empresa / Villa', lead.empresa) : '') +
    rowHtml_('Contacto', lead.contacto) +
    rowHtml_('Servicio / Interés', lead.servicio) +
    (lead.fechaEstimada ? rowHtml_('Fecha estimada', lead.fechaEstimada) : '') +
    rowHtml_('Idioma', lead.lang) +
    rowHtml_('Notas', lead.notas) +
    '    </table>' +
    '    <div style="margin-top: 20px;">' +
    '      <a href="' + sheetUrl + '" style="display: inline-block; background: #B52B25; color: #FFFFFF; text-decoration: none; padding: 10px 18px; border-radius: 4px; font-weight: 600; font-size: 14px;">Abrir CRM en Google Sheets →</a>' +
    '    </div>' +
    '  </div>' +
    '</div>';

  const mailOptions = {
    to: CONFIG.NOTIFY_TO,
    subject: subject,
    body: plainBody,
    htmlBody: htmlBody,
    name: CONFIG.BRAND_NAME + ' Web'
  };
  if (CONFIG.NOTIFY_CC) {
    mailOptions.cc = CONFIG.NOTIFY_CC;
  }
  if (lead.replyToEmail) {
    mailOptions.replyTo = lead.replyToEmail;
  }

  MailApp.sendEmail(mailOptions);
}

/**
 * Envía acuse de recibo automático inmediato al prospecto (en voz de Sofía, EN/ES)
 * usando la API de Resend desde sofia@lasantasofia.com (requiere RESEND_API_KEY en Script Properties).
 * No usa MailApp como respaldo para evitar exponer un correo Gmail personal como remitente.
 */
function sendProspectAutoReply_(lead) {
  if (!lead.replyToEmail) return false;
  const apiKey = PropertiesService.getScriptProperties().getProperty('RESEND_API_KEY');
  if (!apiKey) {
    Logger.log('Auto-reply omitido: falta configurar RESEND_API_KEY en Propiedades de la secuencia de comandos.');
    return false;
  }

  const isEs = String(lead.lang || '').toUpperCase() === 'ES';
  const greetingName = lead.nombre && lead.nombre !== 'Prospecto Web' ? lead.nombre : '';

  const subject = isEs
    ? 'Recibí tu solicitud — Santa Sofía® (Akumal)'
    : 'I received your inquiry — Santa Sofía® (Akumal)';

  const waMsg = isEs
    ? 'Hola Sofía, acabo de enviar mi consulta en lasantasofia.com para ' + lead.servicio + (lead.fechaEstimada ? ' (' + lead.fechaEstimada + ')' : '') + '.'
    : 'Hello Sofía, I just sent my inquiry on lasantasofia.com for ' + lead.servicio + (lead.fechaEstimada ? ' (' + lead.fechaEstimada + ')' : '') + '.';
  const waLink = CONFIG.WHATSAPP_URL + '?text=' + encodeURIComponent(waMsg);

  const plainBody = isEs
    ? [
        'Hola' + (greetingName ? ' ' + greetingName : '') + ',',
        '',
        'Gracias por escribirme. Ya recibí tu solicitud para ' + lead.servicio + (lead.fechaEstimada ? ' (fecha estimada: ' + lead.fechaEstimada + ')' : '') + '.',
        '',
        'Voy a revisar personalmente la disponibilidad para tu fecha y te responderé en menos de 24 horas con los detalles y tu cotización a medida.',
        '',
        'Si tu fecha es urgente o prefieres conversar ahora mismo, puedes escribirme directo por WhatsApp:',
        waLink,
        '',
        'Con cariño,',
        'Sofía',
        'Santa Sofía® · Akumal, Riviera Maya',
        'https://lasantasofia.com/es/'
      ].join('\n')
    : [
        'Hello' + (greetingName ? ' ' + greetingName : '') + ',',
        '',
        'Thank you for reaching out. I have received your inquiry for ' + lead.servicio + (lead.fechaEstimada ? ' (estimated date: ' + lead.fechaEstimada + ')' : '') + '.',
        '',
        'I will personally check availability for your date and reply within 24 hours with full details and a tailored quote.',
        '',
        'If your date is urgent or you prefer to chat right away, feel free to message me directly on WhatsApp:',
        waLink,
        '',
        'Warmly,',
        'Sofía',
        'Santa Sofía® · Akumal, Riviera Maya',
        'https://lasantasofia.com/'
      ].join('\n');

  const htmlBody =
    '<div style="font-family: -apple-system, BlinkMacSystemFont, sans-serif; color: #142222; max-width: 560px; line-height: 1.6;">' +
    '  <div style="background: #163F40; color: #F7F5F0; padding: 20px 24px; border-radius: 6px 6px 0 0;">' +
    '    <div style="font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; opacity: 0.85;">Santa Sofía® · Akumal</div>' +
    '    <h2 style="margin: 6px 0 0; font-size: 20px; font-weight: 500;">' + escapeHtml_(isEs ? 'Recibí tu consulta' : 'Your inquiry is in my inbox') + '</h2>' +
    '  </div>' +
    '  <div style="border: 1px solid #E2DDD3; border-top: 0; padding: 22px 24px; background: #FFFFFF; border-radius: 0 0 6px 6px;">' +
    '    <p style="margin: 0 0 14px;">' + escapeHtml_(isEs ? ('Hola' + (greetingName ? ' ' + greetingName : '') + ',') : ('Hello' + (greetingName ? ' ' + greetingName : '') + ',')) + '</p>' +
    '    <p style="margin: 0 0 14px;">' +
      (isEs
        ? 'Gracias por escribirme. Ya recibí tu solicitud para <strong>' + escapeHtml_(lead.servicio) + '</strong>' + (lead.fechaEstimada ? ' (fecha estimada: <strong>' + escapeHtml_(lead.fechaEstimada) + '</strong>)' : '') + '.'
        : 'Thank you for reaching out. I have received your inquiry for <strong>' + escapeHtml_(lead.servicio) + '</strong>' + (lead.fechaEstimada ? ' (estimated date: <strong>' + escapeHtml_(lead.fechaEstimada) + '</strong>)' : '') + '.') +
    '    </p>' +
    '    <p style="margin: 0 0 18px;">' +
      escapeHtml_(isEs
        ? 'Revisaré personalmente la disponibilidad y te responderé en menos de 24 horas con todos los detalles y una cotización a medida.'
        : 'I will personally check availability and reply within 24 hours with full details and a tailored quote.') +
    '    </p>' +
    '    <div style="margin: 20px 0;">' +
    '      <a href="' + waLink + '" style="display: inline-block; background: #B52B25; color: #FFFFFF; text-decoration: none; padding: 11px 18px; border-radius: 4px; font-weight: 600; font-size: 14px;">' +
      escapeHtml_(isEs ? 'Escribir a Sofía por WhatsApp →' : 'Message Sofía on WhatsApp →') +
    '      </a>' +
    '    </div>' +
    '    <p style="margin: 18px 0 0; font-size: 14px; color: #435555;">' +
      (isEs ? 'Con cariño,<br><strong>Sofía</strong><br>Santa Sofía® · Akumal, Riviera Maya' : 'Warmly,<br><strong>Sofía</strong><br>Santa Sofía® · Akumal, Riviera Maya') +
    '    </p>' +
    '  </div>' +
    '</div>';

  const response = UrlFetchApp.fetch('https://api.resend.com/emails', {
    method: 'post',
    contentType: 'application/json',
    headers: {
      Authorization: 'Bearer ' + apiKey
    },
    payload: JSON.stringify({
      from: CONFIG.RESEND_FROM,
      to: [lead.replyToEmail],
      reply_to: CONFIG.PUBLIC_EMAIL,
      subject: subject,
      html: htmlBody,
      text: plainBody
    }),
    muteHttpExceptions: true
  });

  const code = response.getResponseCode();
  if (code >= 200 && code < 300) {
    return true;
  }
  Logger.log('Resend error (' + code + '): ' + response.getContentText());
  return false;
}

function rowHtml_(label, value) {
  return '<tr>' +
    '<td style="padding: 8px 10px 8px 0; color: #526666; font-weight: 600; width: 38%; border-bottom: 1px solid #F0ECE4;">' + escapeHtml_(label) + '</td>' +
    '<td style="padding: 8px 0; color: #142222; border-bottom: 1px solid #F0ECE4;">' + escapeHtml_(value || '—') + '</td>' +
    '</tr>';
}

function escapeHtml_(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
