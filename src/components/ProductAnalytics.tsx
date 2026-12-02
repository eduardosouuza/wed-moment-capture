import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { identifyAnalyticsUser, trackAnalyticsPage } from '@/lib/productAnalytics';

export function ProductAnalytics(): null {
  const location = useLocation();
  const { user, profile } = useAuth();
  useEffect(() => { identifyAnalyticsUser(user?.id || null, profile?.plan); }, [user?.id, profile?.plan]);
  useEffect(() => { trackAnalyticsPage(location.pathname, !!location.search || !!location.hash); }, [location.pathname, location.search, location.hash]);
  return null;
}
