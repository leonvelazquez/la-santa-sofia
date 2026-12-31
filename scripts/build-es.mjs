#!/usr/bin/env node
/**
 * Builds static Spanish version (/es/index.html) from index.html
 * so Google and AI crawlers (GPTBot, ClaudeBot, PerplexityBot) read
 * pre-rendered Spanish HTML with its own canonical URL and hreflang.
 *
 * Usage: node scripts/build-es.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcPath = path.join(rootDir, 'index.html');
const outDir = path.join(rootDir, 'es');
const outPath = path.join(outDir, 'index.html');

const srcHtml = fs.readFileSync(srcPath, 'utf8');

// 1. Extract the `const copy = { ... };` dictionary directly from index.html
const copyStart = srcHtml.indexOf('const copy = {');
if (copyStart === -1) throw new Error('Could not find `const copy = {` in index.html');
const fnMarker = srcHtml.indexOf('function setLanguage(', copyStart);
if (fnMarker === -1) throw new Error('Could not find `function setLanguage(` after copy object');

const copyCode = srcHtml.slice(copyStart, fnMarker) + '\ncopy;';
const copy = vm.runInNewContext(copyCode, {});
const es = copy.es;
if (!es) throw new Error('Could not extract copy.es');

const escapeHtml = (str) =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const escapeAttr = (str) =>
  escapeHtml(str).replace(/"/g, '&quot;');

let out = srcHtml;

// 2. HTML lang, canonical, title, meta description & OpenGraph/Twitter tags
out = out.replace('<html lang="en">', '<html lang="es">');
out = out.replace(
  '<link rel="canonical" href="https://lasantasofia.com/" />',
  '<link rel="canonical" href="https://lasantasofia.com/es/" />'
);

const esTitle = es['meta.title'] || 'Santa Sofía® | Ceremonias Mayas Sagradas y Yoga en Akumal';
const esDesc =
  'Yoga en Akumal (Clases Drop-In de invierno, Yoga Privado en Villas y Retiro 6–10 feb 2027) y Ceremonias Mayas y Simbólicas bilingües desde $400 USD en Akumal, Puerto Aventuras y Tulum.';

out = out.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(esTitle)}</title>`);
out = out.replace(
  /<meta name="description" content="[^"]*" \/>/,
  `<meta name="description" content="${escapeAttr(esDesc)}" />`
);
out = out.replace(
  '<meta property="og:url" content="https://lasantasofia.com/" />',
  '<meta property="og:url" content="https://lasantasofia.com/es/" />'
);
out = out.replace(
  /<meta property="og:title" content="[^"]*" \/>/,
  `<meta property="og:title" content="${escapeAttr(esTitle)}" />`
);
out = out.replace(
  /<meta property="og:description" content="[^"]*" \/>/,
  `<meta property="og:description" content="${escapeAttr(esDesc)}" />`
);
out = out.replace(
  /<meta property="og:image:alt" content="[^"]*" \/>/,
  '<meta property="og:image:alt" content="Ceremonia Maya a la luz de las velas en un cenote de Akumal — Santa Sofía®" />'
);
out = out.replace(
  /<meta name="twitter:title" content="[^"]*" \/>/,
  `<meta name="twitter:title" content="${escapeAttr(esTitle)}" />`
);
out = out.replace(
  /<meta name="twitter:description" content="[^"]*" \/>/,
  `<meta name="twitter:description" content="${escapeAttr(esDesc)}" />`
);

// 3. Rewrite relative asset & favicon paths for /es/ subdirectory (including srcset & JS arrays)
out = out
  .replace(/(href|src|poster|data-lightbox-src|data-gallery-src)="assets\//g, '$1="../assets/')
  .replace(/srcset="([^"]+)"/g, (full, val) => `srcset="${val.replace(/(?<!\.\.\/)assets\//g, '../assets/')}"`)
  .replace(/(href)="(favicon[^"]+|apple-touch-icon\.png)"/g, '$1="../$2"')
  .replace(/(?<!https:\/\/lasantasofia\.com\/)(?<!\.\.\/)assets\/images\//g, '../assets/images/')
  .replace('aria-label="Open navigation menu"', 'aria-label="Abrir menú de navegación"')
  .replace('aria-label="Mobile navigation"', 'aria-label="Navegación móvil"')
  .replace('aria-label="Key highlights"', 'aria-label="Puntos clave"')
  .replace('aria-label="Play altar and copal opening video with audio"', 'aria-label="Reproducir video de apertura del altar y copal con audio"')
  .replace('aria-label="Play bilingual ceremony video with audio"', 'aria-label="Reproducir video de ceremonia bilingüe con audio"')
  .replace('aria-label="Play rebozo and drum blessing video with audio"', 'aria-label="Reproducir video de bendición con rebozo y tambor con audio"')
  .replace(/src="\.\.\/assets\/videos\/([^"]+)\.en\.vtt" default/g, 'src="../assets/videos/$1.en.vtt"')
  .replace(/src="\.\.\/assets\/videos\/([^"]+)\.es\.vtt" \/>/g, 'src="../assets/videos/$1.es.vtt" default />');

// 4. Update language toggle aria-current defaults & pre-render Spanish WhatsApp hrefs
out = out
  .replace('<a id="langEn" href="/" hreflang="en" aria-current="page">EN</a>', '<a id="langEn" href="/" hreflang="en">EN</a>')
  .replace('<a id="langEs" href="/es/" hreflang="es">ES</a>', '<a id="langEs" href="/es/" hreflang="es" aria-current="page">ES</a>')
  .replaceAll(
    'https://wa.me/529848762652?text=Hello%20Sof%C3%ADa%2C%20I%20would%20like%20to%20check%20availability%20in%20Akumal.',
    'https://wa.me/529848762652?text=Hola%20Sof%C3%ADa%2C%20me%20gustar%C3%ADa%20consultar%20disponibilidad%20en%20Akumal.'
  )
  .replace(
    'https://wa.me/529848762652?text=Hello%20Sof%C3%ADa%2C%20I%20am%20a%20wedding%20planner%20%2F%20retreat%20host%20%2F%20villa%20manager%20interested%20in%20partnering.',
    'https://wa.me/529848762652?text=Hola%20Sof%C3%ADa%2C%20soy%20wedding%20planner%20%2F%20administrador%20de%20villa%20y%20me%20gustar%C3%ADa%20conocer%20tarifas%20de%20aliado.'
  )
  .replaceAll(
    'https://wa.me/529848762652?text=Hello%20Sof%C3%ADa%2C%20I%20would%20like%20to%20see%20the%20full%20program%20and%20register%20for%20the%20Yoga%20en%20Akumal%20Retreat%20(Feb%206%E2%80%9310%2C%202027).',
    'https://wa.me/529848762652?text=Hola%20Sof%C3%ADa%2C%20quiero%20consultar%20el%20programa%20e%20inscribirme%20al%20Retiro%20Yoga%20en%20Akumal%20(6%E2%80%9310%20feb%202027).'
  )
  .replaceAll(
    'https://wa.me/529848762652?text=Hello%20Sof%C3%ADa%2C%20I%20plan%20to%20join%20a%20Morning%20Drop-In%20Yoga%20class%20at%20Yoga%20en%20Akumal.',
    'https://wa.me/529848762652?text=Hola%20Sof%C3%ADa%2C%20quiero%20asistir%20a%20una%20clase%20Drop-In%20de%20Yoga%20en%20Akumal.'
  )
  .replaceAll(
    'https://wa.me/529848762652?text=Hello%20Sof%C3%ADa%2C%20I%20read%20your%20FAQs%20and%20have%20a%20quick%20question%20about%20availability%20in%20Akumal.',
    'https://wa.me/529848762652?text=Hola%20Sof%C3%ADa%2C%20le%C3%AD%20las%20preguntas%20frecuentes%20y%20tengo%20una%20duda%20sobre%20disponibilidad%20en%20Akumal.'
  )
  .replaceAll(
    'https://wa.me/529848762652?text=Hello%20Sof%C3%ADa%2C%20I%20would%20like%20to%20request%20a%20videocall%20to%20meet%20you%20and%20ask%20about%20our%20ceremony.',
    'https://wa.me/529848762652?text=Hola%20Sof%C3%ADa%2C%20me%20gustar%C3%ADa%20pedir%20una%20videollamada%20para%20conocerte%20y%20resolver%20dudas%20sobre%20nuestra%20ceremonia.'
  );

// 4b. Faithful Spanish translation of the 6 FAQPage JSON-LD entries (no rewriting)
const esFaqMainEntity = [
  {
    '@type': 'Question',
    name: '¿Dónde puede realizarse nuestra Ceremonia Maya o Simbólica, y la renta del lugar está incluida?',
    acceptedAnswer: {
      '@type': 'Answer',
      text: 'La renta del lugar se paga por separado de los honorarios de Ceremonia de Sofía. Tienes cuatro opciones centradas en Akumal: (1) rentar el Centro Ceremonial de Santa Sofía en Bahía de Akumal (con cenote y playa caribeña además de vistas a los icónicos cañones); (2) Sofía se traslada a tu villa, playa, hotel o cenote elegido en Akumal, Puerto Aventuras y Tulum; (3) reservar una cueva natural tipo catedral directamente a través de Sofía; o (4) pedirle a Sofía que recomiende cenotes de selva a cielo abierto seleccionados cerca de Akumal.'
    }
  },
  {
    '@type': 'Question',
    name: '¿Cuánto dura una Ceremonia y qué pasa si llueve?',
    acceptedAnswer: {
      '@type': 'Answer',
      text: 'Las Ceremonias de Boda Maya y Simbólica duran de 30 a 45 minutos (desde $400 USD con anticipo del 30–50%; renta de venue aparte) e incluyen un altar artesanal de mandala floral, incienso de copal, velas, elementos ceremoniales sagrados, guion bilingüe personalizado y coordinación con el fotógrafo. Las políticas de lluvia dependen de cada locación o venue; para resguardo natural ante la lluvia, la Cueva Catedral Natural es una opción subterránea.'
    }
  },
  {
    '@type': 'Question',
    name: '¿Cómo funcionan las Clases de Yoga Abiertas (Drop-In) en Yoga en Akumal?',
    acceptedAnswer: {
      '@type': 'Answer',
      text: 'Las clases abiertas de Tantra Yoga se imparten exclusivamente durante la temporada de invierno (noviembre, diciembre, enero, febrero y marzo) todos los lunes, miércoles y viernes a las 8:00 AM en Yoga en Akumal, dentro de Hotel Las Casitas Akumal. No se requiere reservación: el costo es de $20 USD o $350 MXN por clase, con tapetes, bloques y accesorios incluidos.'
    }
  },
  {
    '@type': 'Question',
    name: '¿Cuánto cuestan las Sesiones Privadas de Yoga en Akumal y para quién son?',
    acceptedAnswer: {
      '@type': 'Answer',
      text: 'Las Sesiones Privadas de Yoga de 60 o 90 minutos están disponibles todo el año en Akumal con tapetes y accesorios incluidos: $65 USD por clase para 1–2 participantes, $25 USD por persona para 3–10 participantes y $20 USD por persona para grupos de más de 10 yoguis. Los niños menores de 12 años practican gratis. Sofía adapta las sesiones para Retiros de Mujeres, vacaciones, cumpleaños, despedidas de soltera, familias, parejas pre-boda y grupos de boda.'
    }
  },
  {
    '@type': 'Question',
    name: '¿Nuestra Ceremonia puede oficiarse en inglés, español o ambos idiomas?',
    acceptedAnswer: {
      '@type': 'Answer',
      text: 'Sí. Sofía oficia con fluidez en inglés, español o en un formato bilingüe EN/ES tejido de manera natural para que parejas internacionales y familiares de ambos idiomas se sientan completamente incluidos.'
    }
  },
  {
    '@type': 'Question',
    name: '¿Cuándo es el próximo Retiro de Yoga en Akumal y cómo funcionan las alianzas para planners o Retiros?',
    acceptedAnswer: {
      '@type': 'Answer',
      text: 'El próximo Retiro anual de Yoga en Akumal con Santa Sofía se realiza del 6 al 10 de febrero de 2027 en Akumal (cupo máximo 18 personas). Es un retiro abierto sin pago forzoso de hospedaje ni alimentos, con libertad de tomar el retiro completo o clases y talleres individuales registrándote directamente con Sofía por WhatsApp.'
    }
  }
];

// 4c. Faithful Spanish localization of Person, LocalBusiness, OfferCatalog & VideoObject nodes
const esOfferCatalog = {
  '@type': 'OfferCatalog',
  name: 'Ceremonias, Retiros y Yoga en Akumal',
  itemListElement: [
    {
      '@type': 'Offer',
      priceSpecification: {
        '@type': 'PriceSpecification',
        minPrice: '400',
        priceCurrency: 'USD'
      },
      itemOffered: {
        '@type': 'Service',
        name: 'Ceremonias de Boda Maya y Simbólica',
        serviceType: 'Oficiante de Bodas y Ceremonia Maya',
        description:
          'Bodas destino íntimas, renovación de votos y Bendiciones Mayas bilingües (ES/EN) de 30–45 minutos desde $400 USD (anticipo del 30–50% para apartar; renta de venue aparte). En el Centro Ceremonial de Santa Sofía (Cenote + Playa en Bahía de Akumal), Cueva Catedral Natural, cenotes de selva cerca de Akumal o tu venue en Akumal, Puerto Aventuras y Tulum.'
      }
    },
    {
      '@type': 'Offer',
      itemOffered: {
        '@type': 'Service',
        name: 'Pedidas de Mano Sorpresa en Cenote y Playa',
        serviceType: 'Ritual de Bendición para Pedida de Mano',
        description:
          'Ritual privado de 20–30 minutos con planeación discreta previa junto a fotógrafos y decoradores locales, incluyendo altar floral y velas.'
      }
    },
    {
      '@type': 'Offer',
      price: '20',
      priceCurrency: 'USD',
      itemOffered: {
        '@type': 'Service',
        name: 'Clases Abiertas (Drop-In) de Tantra Yoga en Invierno — Yoga en Akumal',
        serviceType: 'Clase de Yoga Drop-In',
        description:
          'Clases abiertas de Tantra Yoga en temporada de invierno todos los lunes, miércoles y viernes a las 8:00 AM (noviembre a marzo) en Yoga en Akumal, dentro de Hotel Las Casitas Akumal. Sin reservación. $20 USD o $350 MXN por clase con tapetes, bloques y props incluidos.'
      }
    },
    {
      '@type': 'Offer',
      price: '65',
      priceCurrency: 'USD',
      itemOffered: {
        '@type': 'Service',
        name: 'Sesiones Privadas de Yoga y Retiros para Mujeres en Akumal',
        serviceType: 'Instrucción Privada de Yoga a Domicilio y Facilitación de Retiros',
        description:
          'Sesiones privadas todo el año de 60 o 90 minutos en tu villa o casa en Akumal: $65 USD/clase (1–2 participantes), $25 USD/persona (3–10 participantes), $20 USD/persona (10+ yoguis). Niños menores de 12 años gratis. Adaptadas para Retiros de Mujeres (Yoga + Ceremonias), vacaciones, cumpleaños, despedidas de soltera, familias, parejas pre-boda y grupos de boda.'
      }
    },
    {
      '@type': 'Offer',
      itemOffered: {
        '@type': 'Service',
        name: 'Retiro Anual Yoga en Akumal (6 al 10 de febrero de 2027)',
        serviceType: 'Retiro de Yoga',
        description:
          'Retiro anual abierto Yoga en Akumal con Santa Sofía (6 al 10 de febrero de 2027, cupo máximo 18 personas). Elige tu propio hospedaje y alimentos (con orientación local de Sofía) e inscríbete al retiro completo o a clases y talleres individuales vía WhatsApp. Incluye Tantra Hatha Yoga multinivel, Mudras, Mantras, Ecstatic Dance, Rituales, Respiración, Meditación y Journaling.'
      }
    }
  ]
};

const esVideosByUrl = {
  'https://lasantasofia.com/assets/videos/ceremony-altar-cenote.mp4': {
    name: 'Altar Sagrado y apertura con copal — Ceremonia Maya en cenote de Akumal',
    description:
      'Sofía abriendo una Ceremonia Maya a la luz de las velas en un cenote de Akumal con altar floral en mandala hecho a mano, incienso de copal y arpa en vivo.',
    inLanguage: 'es'
  },
  'https://lasantasofia.com/assets/videos/ceremony-officiating-en.mp4': {
    name: 'Guía bilingüe de Boda Maya en inglés y español — Santa Sofía',
    description:
      'Sofía oficiando una Ceremonia de Boda Maya bilingüe dentro de un cenote en Akumal con arpa en vivo.',
    inLanguage: 'es'
  },
  'https://lasantasofia.com/assets/videos/ceremony-blessing-drum.mp4': {
    name: 'Abrazo ancestral con rebozo y Bendición con tambor ceremonial — Santa Sofía',
    description:
      'Sofía guiando el abrazo con rebozo sagrado y la bendición con tambor ceremonial dentro de un cenote en Akumal.',
    inLanguage: 'es'
  }
};

out = out.replace(
  /(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/,
  (full, openTag, jsonText, closeTag) => {
    const graph = JSON.parse(jsonText);
    for (const node of graph['@graph'] || []) {
      const types = Array.isArray(node['@type']) ? node['@type'] : [node['@type']];
      if (types.includes('Person')) {
        node.jobTitle = 'Oficiante de Bodas Mayas y Simbólicas e Instructora de Tantra Yoga';
      }
      if (types.includes('LocalBusiness')) {
        node.description =
          'Ceremonias Mayas Sagradas y Simbólicas bilingües (español e inglés) en el Centro Ceremonial de Santa Sofía (Cenote + Playa en Bahía de Akumal), con cobertura en Akumal, Puerto Aventuras y Tulum, Retiros para Mujeres y Yoga en Akumal (santuario de Tantra Yoga con más de 30 años).';
        node.hasOfferCatalog = esOfferCatalog;
      }
      if (types.includes('FAQPage')) {
        node['@id'] = 'https://lasantasofia.com/es/#faq';
        node.inLanguage = 'es';
        node.mainEntity = esFaqMainEntity;
      }
      if (types.includes('VideoObject') && esVideosByUrl[node.contentUrl]) {
        Object.assign(node, esVideosByUrl[node.contentUrl]);
      }
    }
    return `${openTag}\n${JSON.stringify(graph, null, 2)}\n  ${closeTag}`;
  }
);

// 5. Pre-render [data-i18n-placeholder]
out = out.replace(
  /(<[^>]*data-i18n-placeholder="([^"]+)"[^>]*?)\splaceholder="[^"]*"([^>]*>)/g,
  (full, pre, key, post) => (es[key] ? `${pre} placeholder="${escapeAttr(es[key])}"${post}` : full)
);
out = out.replace(
  /(<[^>]*?)\splaceholder="[^"]*"([^>]*data-i18n-placeholder="([^"]+)"[^>]*>)/g,
  (full, pre, post, key) => (es[key] ? `${pre} placeholder="${escapeAttr(es[key])}"${post}` : full)
);

// 6. Pre-render [data-i18n] and [data-i18n-html] in the HTML body (before <script>)
const scriptIdx = out.indexOf('<script>', out.indexOf('</main>'));
let headAndBody = scriptIdx !== -1 ? out.slice(0, scriptIdx) : out;
const tailScripts = scriptIdx !== -1 ? out.slice(scriptIdx) : '';

// Replace inner content of elements with data-i18n-html="..." (non-nested same tag)
headAndBody = headAndBody.replace(
  /<([a-z0-9]+)([^>]*\bdata-i18n-html="([^"]+)"[^>]*)>([\s\S]*?)<\/\1>/gi,
  (full, tag, attrs, key, inner) => (es[key] ? `<${tag}${attrs}>${es[key]}</${tag}>` : full)
);

// Replace inner text of elements with data-i18n="..."
headAndBody = headAndBody.replace(
  /<([a-z0-9]+)([^>]*\bdata-i18n="([^"]+)"[^>]*)>([\s\S]*?)<\/\1>/gi,
  (full, tag, attrs, key, inner) => (es[key] ? `<${tag}${attrs}>${escapeHtml(es[key])}</${tag}>` : full)
);

out = headAndBody + tailScripts;

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outPath, out, 'utf8');
console.log(`Generated ${path.relative(rootDir, outPath)} (${out.length.toLocaleString()} bytes) with ${Object.keys(es).length} ES keys.`);
