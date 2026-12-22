const cron = require("node-cron");
const User = require("../services/userService")
const App = require("../services/appService");
const Oppslag = require("../services/oppslagService")
const Translate = require("../services/translateService")

async function getAllDataForDigest (user_id, periode) {
    const ulest = await User.getUlestOversiktFraDB(user_id)
    const aktiviteter = await User.getAktiviteterSistePeriode(user_id, periode)
    let data = {}
    data['ulest'] = ulest
    data['aktiviteter'] = aktiviteter

    return data
}

async function sendDigest (periode, tid) {
    const users = await User.getUserEmailByPeriod(periode)
    for (const user of users) {
        // One failed email must not stop the rest.
        try {
            const data = await getAllDataForDigest(user.user_id, periode)
            data['tid'] = tid
            data['brukernavn'] = user.brukernavn
            await App.sendEpost(user.epost, "Siste aktiviteter på Baksida", 'aktivitet.ejs', 'admin@jisho.no', data)
        } catch (err) {
            console.error(`[digest] Failed for user ${user.user_id}:`, err)
        }
    }
}

// Counts weeks from a fixed date. Week numbers do not work: 53 and 1 are both odd.
const isBiweeklyDigestWeek = (date) => Math.floor(date.getTime() / (7 * 24 * 60 * 60 * 1000)) % 2 === 0

// Logs errors, so that a failed job is easy to find in the log.
const run = (name, fn) => async () => {
    try {
        await fn()
    } catch (err) {
        console.error(`[${name}] Job failed:`, err)
    }
}

module.exports = {
    sendDigest,
    isBiweeklyDigestWeek,
    digestEmails: async () => {
        cron.schedule("0 17 * * *", run('digest', () => sendDigest(1, 'den siste dagen')))

        cron.schedule("0 18 * * 0", run('digest', () => sendDigest(7, 'de siste 7 dagene')))

        cron.schedule("0 19 * * 0", run('digest', async () => {
            if (isBiweeklyDigestWeek(new Date())) await sendDigest(14, 'de siste 14 dagene')
        }))

        cron.schedule("0 4 * * 0", run('generateRelatedWords', () => Oppslag.generateRelatedWords()))

        // Weekly translation of user-requested words (ønsker) — Sunday at 05:00
        cron.schedule("0 5 * * 0", async () => {
            if (!process.env.ANTHROPIC_API_KEY) {
                console.log('[translateØnsker] No ANTHROPIC_API_KEY, skipping')
                return
            }

            try {
                const words = await App.getUntranslatedRequests()
                if (words.length === 0) {
                    console.log('[translateØnsker] No untranslated ønsker.')
                    return
                }
                await Translate.translateAndInsertØnsker(words)
            } catch (err) {
                console.error('[translateØnsker] Fatal error:', err)
            }
        })
    }
}