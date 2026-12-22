const MAX_LENGTH = 50 // brukere.epost is varchar(50)

// Deliberately simple. Nested quantifiers here can take exponential time on
// crafted input, and commas and brackets could smuggle in extra recipients.
const EMAIL = /^[^\s@,;:<>()[\]"\\]+@[\p{L}\p{N}.-]+\.[\p{L}\p{N}-]{2,}$/u

module.exports = {
    isValidEmail: (email) =>
        typeof email === 'string' && email.length <= MAX_LENGTH && EMAIL.test(email),
}
