// Deleting the account signs the user out, which opens the Welcome page. This
// tells that page to say what happened.
const key = 'jawab-aya-account-deleted'

export const markAccountDeleted = () => sessionStorage.setItem(key, 'yes')
export const wasAccountDeleted = () => sessionStorage.getItem(key) !== null
export const forgetAccountDeleted = () => sessionStorage.removeItem(key)
