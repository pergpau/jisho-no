const Forslag = require("../services/forslagService")
const App = require("../services/appService")
const db = require("../db/database")
const msg = require('../locale/msg.json')
const { isDefinisjon, isId, isPrioritet } = require('../utils/validation')

// Runs fn on a suggestion that is still open. fn returns the message to send.
// Everything fn does is saved together, or not at all if it fails.
async function medAapentForslag (req, res, fn) {
    const forslag_id = req.params.id
    const [status, melding] = await db.withTransaction(async (query) => {
        const forslag = await Forslag.laasForslag(forslag_id, query)
        if (!forslag) return [404, msg.generell_error]
        if (forslag.status !== 0) return [400, msg.forslag.avsluttet]
        return fn(forslag_id, forslag, query)
    })
    res.status(status).send(melding)
}

module.exports = {
    addForslag: async (req, res) => {
        const nye_forslag = req.body.nye_forslag
        const lemma_id = req.params.id
        const user_id = res.locals.user_id

        if (!Array.isArray(nye_forslag) || nye_forslag.length === 0) {
            return res.status(400).send(msg.forslag.minst_ett)
        }
        // Check all of them before saving any.
        for (const forslag of nye_forslag) {
            if (!isDefinisjon(forslag?.definisjon)) {
                return res.status(400).send(msg.forslag.ugyldig_definisjon)
            }
            if (forslag.replaces_def_id != null) {
                const valid = isId(forslag.replaces_def_id)
                    && await Forslag.validateReplacementDef(forslag.replaces_def_id, lemma_id)
                if (!valid) return res.status(400).send(msg.forslag.ugyldig_erstatning)
            }
        }
        await db.withTransaction(async (query) => {
            for (const forslag of nye_forslag) {
                const prioritet = isPrioritet(forslag.prioritet) ? forslag.prioritet : 1
                await Forslag.leggForslagTilDB(lemma_id, user_id, forslag.definisjon, prioritet, forslag.replaces_def_id ?? null, query)
            }
        })
        res.status(200).send(msg.forslag.lagt_til)
    },
    getAiOppslag: async (req, res) => {
        const user_id = res.locals.user_id
        const result = await Forslag.getAiOppslagFraDB(user_id)
        res.status(200).send(result)
    },
    getAllForslag: async (req, res) => {
        const user_id = res.locals.user_id
        const status = req.query.status || 0
        if (!isId(status)) return res.status(400).send(msg.generell_error)
        let forslag = await Forslag.getAktiveForslagFraDB(user_id, status)
        res.status(200).send(forslag)
    },
    getMyForslag: async (req, res) => {
        if (parseInt(req.params.user_id) !== parseInt(res.locals.user_id)) {
            return res.status(403).json({ error: msg.generell_error })
        }
        const user_id = res.locals.user_id
        let forslag = await Forslag.getMyForslagFromDB(user_id)
        res.status(200).send(forslag)
    },
    hentForslag: async (req, res) => {
        const forslag_id = req.params.id
        let forslag = await Forslag.hentEnkeltForslagFraDB(forslag_id)
        res.status(200).send(forslag)
    },
    stemForslag: async (req, res) => {
        const user_id = res.locals.user_id
        const type = req.body.type

        if (type !== 1) return res.status(400).send(msg.generell_error)

        await medAapentForslag(req, res, async (forslag_id, forslag, query) => {
            if (user_id == forslag.user_id) return [400, msg.forslag.eget_forslag]

            const stemmer_bruker = await Forslag.hentStemmerFraBruker(forslag_id, user_id, query)
            if (stemmer_bruker.length > 0 && stemmer_bruker[0].type == type) {
                await Forslag.slettStemmeFraDB(forslag_id, user_id, query)
                return [200, msg.forslag.stemme_fjernet]
            }

            await Forslag.settInnStemmeDB(forslag_id, user_id, type, query)
            const antall_stemmer = await Forslag.hentAntallStemmerPaaForslagFraDB(forslag_id, query)
            if (antall_stemmer.upvotes < 3) return [200, msg.forslag.stemme_mottatt]

            await Forslag.gjorForslagTilDefinisjonDB(forslag_id, null, query)
            await Forslag.settStatusForslag(forslag_id, 1, query)
            return [200, msg.forslag.godkjent_upvotes]
        })
    },
    adminGodkjennForslag: async (req, res) => {
        const { redigert_forslag, endret } = req.body
        // Empty means: approve the text as it is.
        if (redigert_forslag && !isDefinisjon(redigert_forslag)) {
            return res.status(400).send(msg.forslag.ugyldig_definisjon)
        }
        await medAapentForslag(req, res, async (forslag_id, forslag, query) => {
            await Forslag.gjorForslagTilDefinisjonDB(forslag_id, redigert_forslag, query)
            await Forslag.settStatusForslag(forslag_id, endret ? 3 : 2, query)
            console.log(`[AUDIT] user=${res.locals.user_id} action=godkjennForslag forslag_id=${forslag_id}`)
            return [200, msg.forslag.godkjent]
        })
    },
    redigerForslag: async (req, res) => {
        const redigert_forslag = req.body.redigert_forslag
        if (!isDefinisjon(redigert_forslag)) {
            return res.status(400).send(msg.forslag.ugyldig_definisjon)
        }
        await medAapentForslag(req, res, async (forslag_id, forslag, query) => {
            if (res.locals.user_id != forslag.user_id) return [404, msg.generell_error]
            if (redigert_forslag !== forslag.forslag_definisjon) {
                await Forslag.endreForslagDB(forslag_id, redigert_forslag, query)
                // The votes were for the old text.
                await Forslag.nullstillStemmerDB(forslag_id, query)
            }
            return [200, msg.forslag.endret]
        })
    },

    avvisForslag: async (req, res) => {
        await medAapentForslag(req, res, async (forslag_id, forslag, query) => {
            await Forslag.settStatusForslag(forslag_id, 5, query)
            console.log(`[AUDIT] user=${res.locals.user_id} action=avvisForslag forslag_id=${forslag_id}`)
            return [200, msg.forslag.avvist]
        })
    },
    fjernForslag: async (req, res) => {
        const forslag_id = req.params.id
        const user_id = res.locals.user_id
        const slettet = await Forslag.slettForslagFraDB(forslag_id, user_id)
        if (!slettet) return res.status(404).send(msg.generell_error)
        res.status(200).send(msg.forslag.fjernet)
    },
    addAiApproval: async (req, res) => {
        const def_id = req.params.def_id
        const user_id = res.locals.user_id
        await Forslag.addAiApproval(def_id, user_id)
        res.status(200).send(msg.ai_approval.lagt_til)
    },
    removeAiApproval: async (req, res) => {
        const def_id = req.params.def_id
        const user_id = res.locals.user_id
        await Forslag.removeAiApproval(def_id, user_id)
        res.status(200).send(msg.ai_approval.fjernet)
    },
}
