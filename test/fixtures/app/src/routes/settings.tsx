import { lazy } from 'react'
const Panel = lazy(() => import('#/parts/SettingsPanel'))
export const Settings = () => Panel
