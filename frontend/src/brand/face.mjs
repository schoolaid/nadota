/**
 * La carita de SchoolAid como texto SVG. Es un `.mjs` suelto porque también lo lee el plugin de Vite
 * que pinta la capa de apertura (`vite.mjs`), antes de que exista Vue. La animación vive en `face.css`.
 */

export const FACE_VIEWBOX = '352 499 1204 968'

/** Id de la capa que cubre la página mientras abre la app. */
export const OPENING_ID = 'brand-opening'

const [VIEW_X, VIEW_Y, VIEW_WIDTH, VIEW_HEIGHT] = FACE_VIEWBOX.split(' ').map(Number)

const SMILE =
  'M 550 1170 C 545 1172, 545 1174, 554 1196 C 574 1246, 609 1296, 654 1336 C 667 1348, 705 1376, 713 1380 C 714 1380, 718 1382, 722 1385 C 725 1387, 732 1391, 736 1393 C 740 1395, 744 1397, 745 1397 C 749 1399, 769 1409, 776 1411 C 800 1421, 807 1423, 830 1429 C 832 1430, 838 1432, 842 1432 C 846 1433, 852 1435, 856 1435 C 862 1437, 871 1438, 888 1441 C 916 1446, 964 1446, 1001 1443 C 1035 1440, 1084 1429, 1113 1418 C 1116 1417, 1120 1415, 1122 1415 C 1138 1408, 1170 1393, 1184 1385 C 1188 1382, 1192 1380, 1193 1380 C 1197 1378, 1212 1367, 1228 1356 C 1262 1330, 1286 1305, 1312 1269 C 1319 1259, 1321 1256, 1326 1248 C 1327 1245, 1330 1241, 1332 1238 C 1339 1225, 1348 1207, 1354 1190 C 1360 1174, 1360 1174, 1358 1172 C 1356 1169, 1356 1169, 1297 1169 C 1264 1169, 1236 1169, 1236 1170 C 1235 1170, 1232 1173, 1230 1177 C 1209 1215, 1174 1251, 1135 1276 C 1133 1276, 1132 1277, 1131 1278 C 1130 1278, 1128 1280, 1125 1282 C 1102 1297, 1052 1315, 1014 1322 C 980 1327, 932 1328, 907 1324 C 904 1324, 897 1322, 891 1321 C 845 1314, 799 1295, 756 1265 C 724 1243, 693 1209, 675 1176 C 673 1173, 671 1169, 671 1169 C 668 1167, 553 1168, 550 1170'

/** El recorrido de la sonrisa: un trazo ancho que hace de máscara y la va descubriendo. */
const SMILE_LINE =
  'M519,1150C523,1154,532,1162,546,1174C560,1186,585,1211,604,1225C623,1239,643,1241,662,1256C681,1270,701,1295,720,1310C739,1325,759,1336,778,1346C797,1355,817,1363,836,1369C855,1375,875,1379,894,1382C913,1384,933,1386,952,1386C972,1386,992,1384,1011,1382C1031,1379,1050,1374,1069,1369C1088,1363,1108,1356,1127,1346C1146,1336,1166,1325,1185,1310C1204,1294,1224,1270,1243,1256C1262,1242,1282,1239,1301,1226C1320,1212,1345,1187,1359,1174C1373,1161,1381,1154,1386,1150'
const SMILE_LINE_WIDTH = 334

/** Centro y radio de cada ojo. Lo de adentro se dibuja con radio 1 y se escala. */
const EYES = [[647, 793, 273.5], [1259, 793, 273.5]]
const EYE_OPEN = [0.57, 0.598]
const PUPIL = 'M0.0525 -0.4142A0.36 0.36 0 1 1 -0.1425 -0.1357A0.17 0.17 0 0 0 0.0525 -0.4142Z'

const eye = ([x, y, radius]) =>
  `<g transform="translate(${x} ${y}) scale(${radius})"><circle r="1"/>` +
  `<g class="brand-face-lid"><ellipse class="brand-face-open" rx="${EYE_OPEN[0]}" ry="${EYE_OPEN[1]}"/>` +
  `<g class="brand-face-pupil"><path d="${PUPIL}"/></g></g></g>`

/**
 * `id` nombra la máscara de la sonrisa: no se puede repetir en la página, o una carita se queda sin
 * boca cuando la otra se va. `size` es el ancho en px.
 */
export function faceSvg({ id, size, moving = true }) {
  const height = Math.round((size * VIEW_HEIGHT * 100) / VIEW_WIDTH) / 100
  return (
    `<svg class="brand-face" viewBox="${FACE_VIEWBOX}" width="${size}" height="${height}"` +
    ` aria-hidden="true" focusable="false"${moving ? ' data-moving' : ''}>` +
    `<mask id="${id}" maskUnits="userSpaceOnUse" x="${VIEW_X}" y="${VIEW_Y}" width="${VIEW_WIDTH}" height="${VIEW_HEIGHT}">` +
    `<path class="brand-face-line" d="${SMILE_LINE}" pathLength="1" fill="none" stroke="#fff"` +
    ` stroke-width="${SMILE_LINE_WIDTH}" stroke-dasharray="1 2"/></mask>` +
    `<path d="${SMILE}" mask="url(#${id})"/>${EYES.map(eye).join('')}</svg>`
  )
}
