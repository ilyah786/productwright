import { Routes, Route, Navigate } from 'react-router-dom'
import { Guard } from './Guard'
import Enter from './pages/Enter'
import Frame from './pages/Frame'
import Summary from './pages/Summary'
import Crates from './pages/Crates'
import CrateDetail from './pages/CrateDetail'
export const App = () => (
  <Routes>
    <Route path='/enter' element={<Enter />} />
    <Route element={<Frame />}>
      <Route path='/' element={<Navigate to='/desk' replace />} />
      <Route path='/desk' element={<Summary />} />
      <Route
        path='/desk/crates'
        element={
          <Guard need='crates'>
            <Crates />
          </Guard>
        }
      />
      <Route path='/desk/crates/:id' element={<CrateDetail />}>
        <Route index element={<Summary />} />
        <Route path='notes' element={<Crates />} />
      </Route>
    </Route>
  </Routes>
)
