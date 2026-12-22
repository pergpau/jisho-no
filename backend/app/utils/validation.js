const MAX_DEFINISJON = 100 // definisjon.definisjon and forslag.forslag_definisjon
const MAX_KOMMENTAR = 2000
const MAX_INNLEGG = 1000
const MAX_ORD = 50 // oppslag_forslag.oppslag and ønsker.oppslag
const MAX_INT = 2147483647
const MAX_SMALLINT = 32767

const isText = (value, max) =>
    typeof value === 'string' && value.trim() !== '' && value.length <= max

module.exports = {
    isText,
    isDefinisjon: (value) => isText(value, MAX_DEFINISJON),
    isKommentar: (value) => isText(value, MAX_KOMMENTAR),
    isInnlegg: (value) => isText(value, MAX_INNLEGG),
    isOrd: (value) => isText(value, MAX_ORD),
    isId: (value) => ['string', 'number'].includes(typeof value) && /^\d+$/.test(value) && Number(value) <= MAX_INT,
    isPrioritet: (value) => Number.isInteger(value) && value > 0 && value <= MAX_SMALLINT,
    isUuid: (value) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value),
}
