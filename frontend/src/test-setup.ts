// Run the unit tests in a US time zone, so a date read as UTC midnight shows
// up as the day before (plan risk 5).
process.env.TZ = 'America/Los_Angeles'
