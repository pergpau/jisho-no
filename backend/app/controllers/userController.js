const User = require("../services/userService")
const App = require("../services/appService")
const msg = require('../locale/msg.json')
const { isValidEmail } = require('../utils/email')

const isUniqueViolation = (error) => error.code === '23505'

module.exports = {
    getBruker: async (req, res) => {
        if (parseInt(req.params.id) !== parseInt(res.locals.user_id)) {
            return res.status(403).json({ error: msg.generell_error })
        }
        const user_id = res.locals.user_id
        const brukerdata = await User.getBrukerdataFraDB(user_id)
        res.status(200).send(brukerdata)
    },
    loggInn: async (req, res) => {
        const { username, password } = req.body ?? {}
        if (typeof username !== 'string' || typeof password !== 'string') {
            return res.status(401).send(msg.user.logg_inn_error)
        }
        let bruker = await User.hentBrukerMedBrukernavn(username)

        if (bruker.length === 0) {
            return res.status(401).send(msg.user.logg_inn_error)
        }
        bruker = bruker[0]
        const passord_gyldig = User.sjekkPassordBcrypt(password, bruker.passord_hash)
        if (!passord_gyldig || !bruker) {
            return res.status(401).send(msg.user.logg_inn_error)
        }
        const token = User.genererJWT(bruker)
        await User.oppdaterSistInnlogget(bruker.user_id)
        res.status(200).send({ auth: true, token: token, user_id: bruker.user_id, username: bruker.brukernavn, admin: bruker.admin, locale: bruker.locale });
    },

    registrerBruker: async (req, res) => {
        const ny_brukerdata = req.body ?? {}
        const validert = User.validerNyBrukerdata(ny_brukerdata)

        if (!validert.gyldig) {
            return res.status(validert.status).send(validert.melding)
        }
        try {
            await User.opprettBrukerDB(ny_brukerdata)
        } catch (error) {
            if (!isUniqueViolation(error)) throw error
            return res.status(409).send(msg.user.registrer.finnes)
        }
        await App.sendEpost(ny_brukerdata.email, 'Velkommen til baksida.jisho.no', 'velkommen.ejs', 'admin@jisho.no', { brukernavn: ny_brukerdata.username })
        res.status(201).send(msg.user.registrer.ok)
    },
    updateBrukerdata: async (req, res) => {
        if (parseInt(req.params.id) !== parseInt(res.locals.user_id)) {
            return res.status(403).json({ error: msg.generell_error })
        }
        const user_id = res.locals.user_id
        const { gammelt_passord, nytt_passord = '', epost, locale, oppdateringer } = req.body ?? {}
        const message = { ...msg.user.profil.oppdatert }

        if (typeof gammelt_passord !== 'string' || typeof nytt_passord !== 'string') {
            return res.status(400).send(msg.user.profil.feil_passord)
        }
        const korrekt_passord = await User.sjekkPassordMedID(gammelt_passord, user_id)
        if (!korrekt_passord) {
            return res.status(400).send(msg.user.profil.feil_passord)
        }
        if (!isValidEmail(epost)) {
            return res.status(400).send(msg.user.registrer.ugyldig_epost)
        }
        if (locale !== 'no' && locale !== 'ja') {
            return res.status(400).send(msg.user.profil.ugyldig_språk)
        }
        const valid_periods = [0, 1, 7, 14]
        if (!valid_periods.includes(oppdateringer?.opp_periode)) {
            return res.status(400).send(msg.user.profil.ugyldig_periode)
        }
        const isOnOff = (value) => [0, 1, true, false].includes(value)
        if (!isOnOff(oppdateringer.opp_kommentar_eget) || !isOnOff(oppdateringer.opp_svar)) {
            return res.status(400).send(msg.generell_error)
        }
        if (nytt_passord != '' && nytt_passord.length < 6) {
            return res.status(400).send(msg.user.registrer.ugyldig_passord)
        }

        try {
            await User.updateProfilDB(user_id, { epost, nytt_passord, locale, oppdateringer })
        } catch (error) {
            if (!isUniqueViolation(error)) throw error
            return res.status(409).send(msg.user.registrer.finnes)
        }
        if (nytt_passord != '') {
            message['no'] += msg.user.profil.passord_oppdatert['no']
            message['ja'] += msg.user.profil.passord_oppdatert['ja']
        }

        res.status(200).send(message)
    },
    updateLastSeen: async (req, res) => {
        const user_id = res.locals.user_id
        await User.updateLastSeenDB(user_id)
        res.status(200).send()
    },
    getAllUsers: async (req, res) => {
        const users = await User.getAllUserDataFromDB()
        res.status(200).send(users)
    },
}
