import {lazy} from 'react';
import {Route,Routes,Navigate,Outlet} from 'react-router-dom';
import {AuthLayout} from '../layouts/AuthLayout';
import {AppLayout} from '../layouts/AppLayout';
import {useAuth} from '../../features/authentication/hooks/useAuth';
import {PageSkeleton} from '../../shared/components/Feedback';
const LoginPage=lazy(()=>import('../../features/authentication/pages/LoginPage'));
const RegisterPage=lazy(()=>import('../../features/authentication/pages/RegisterPage'));
const ReadingsPage=lazy(()=>import('../../features/readings/pages/ReadingsPage'));
const ReportsPage=lazy(()=>import('../../features/reports/pages/ReportsPage'));
function Protected(){const {loading,user}=useAuth();return loading?<PageSkeleton/>:user?<Outlet/>:<Navigate to="/login" replace/>;}
function PublicOnly(){const {loading,user}=useAuth();return loading?<PageSkeleton/>:user?<Navigate to="/readings" replace/>:<Outlet/>;}
export function AppRoutes(){return <Routes><Route element={<PublicOnly/>}><Route element={<AuthLayout/>}><Route path="/login" element={<LoginPage/>}/><Route path="/register" element={<RegisterPage/>}/></Route></Route><Route element={<Protected/>}><Route element={<AppLayout/>}><Route path="/readings" element={<ReadingsPage/>}/><Route path="/reports" element={<ReportsPage/>}/></Route></Route><Route path="*" element={<Navigate to="/readings" replace/>}/></Routes>;}
