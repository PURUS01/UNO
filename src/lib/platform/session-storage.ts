// Where the sign-in session is kept. On phones this installs a SQLite-backed localStorage.
import 'expo-sqlite/localStorage/install';

export const sessionStorage: Storage = localStorage;
