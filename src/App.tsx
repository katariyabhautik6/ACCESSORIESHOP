import { ERPProvider, useERP } from './context/ERPContext';
import { LoginPage } from './components/auth/LoginPage';
import { AppShell } from './components/layout/AppShell';
import { DashboardPage } from './components/dashboard/DashboardPage';
import { SalesDashboard } from './components/dashboard/SalesDashboard';
import { ProductionManagerDashboard } from './components/dashboard/ProductionManagerDashboard';
import { OperatorDashboard } from './components/dashboard/OperatorDashboard';
import { AccountantDashboard } from './components/dashboard/AccountantDashboard';
import { SalesOrdersPage } from './components/modules/SalesOrdersPage';
import { ProductionPlanningPage } from './components/modules/ProductionPlanningPage';
import { ProductionPage } from './components/modules/ProductionPage';
import { InventoryPage } from './components/modules/InventoryPage';
import { QualityControlPage } from './components/modules/QualityControlPage';
import { FinalProductionPage } from './components/modules/FinalProductionPage';
import { TallyIntegrationPage } from './components/modules/TallyIntegrationPage';
import { BillingPage } from './components/modules/BillingPage';
import { ReportsPage } from './components/modules/ReportsPage';
import { ActivityLogPage } from './components/modules/ActivityLogPage';
import { SettingsPage } from './components/modules/SettingsPage';
import { ToastContainer } from './components/ui';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { ThemeProvider } from './context/ThemeContext';

function ERPWorkspace() {
  const { user, activeSection } = useERP();

  if (!user) {
    return (
      <>
        <LoginPage />
        <ToastContainer />
      </>
    );
  }

  const renderDashboardByRole = () => {
    switch (user.role) {
      case 'sales_executive':
        return <SalesDashboard />;
      case 'production_manager':
        return <ProductionManagerDashboard />;
      case 'production_operator':
        return <OperatorDashboard />;
      case 'accountant':
        return <AccountantDashboard />;
      case 'admin':
      default:
        return <DashboardPage />;
    }
  };

  const renderSection = () => {
    switch (activeSection) {
      case 'dashboard':
        return renderDashboardByRole();
      case 'sales_orders':
        return <SalesOrdersPage />;
      case 'production_planning':
        return <ProductionPlanningPage />;
      case 'production':
        return <ProductionPage />;
      case 'inventory':
        return <InventoryPage />;
      case 'quality_control':
        return <QualityControlPage />;
      case 'final_production':
        return <FinalProductionPage />;
      case 'tally_integration':
        return <TallyIntegrationPage />;
      case 'billing':
        return <BillingPage />;
      case 'reports':
        return <ReportsPage />;
      case 'activity_log':
        return <ActivityLogPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return <AppShell>{renderSection()}</AppShell>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ERPProvider>
          <ERPWorkspace />
        </ERPProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
