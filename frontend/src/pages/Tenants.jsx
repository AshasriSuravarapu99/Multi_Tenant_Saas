import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { tenantAPI } from '../services/api';

const Tenants = () => {
  const { user } = useAuth();
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user && user.role === 'super_admin') {
      loadTenants();
    } else {
      setLoading(false);
    }
  }, [user]);

  const loadTenants = async () => {
    try {
      const response = await tenantAPI.listTenants();
      setTenants(response.data.data.tenants);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load tenants');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="container" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '50vh' }}>
        <div style={{ color: 'var(--text-secondary)' }}>Loading tenants directory...</div>
      </div>
    );
  }

  if (user?.role !== 'super_admin') {
    return (
      <div className="container">
        <div style={{ padding: '2rem', backgroundColor: 'rgba(239, 68, 68, 0.1)', color: 'var(--danger)', borderRadius: 'var(--radius-lg)', textAlign: 'center' }}>
          <h2 style={{ marginBottom: '0.5rem' }}>Access Denied</h2>
          <p>Only system administrators can view the tenants directory.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ marginBottom: '0.25rem' }}>Platform Tenants</h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>Manage all organizations registered on the platform.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
          <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-secondary)', fontWeight: 600, letterSpacing: '0.05em' }}>Total Tenants</span>
            <span style={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              {tenants.length}
            </span>
          </div>
        </div>
      </div>

      {error && <div className="error" style={{ marginBottom: '1.5rem', padding: '0.75rem', backgroundColor: 'rgba(239, 68, 68, 0.1)', borderRadius: '0.5rem', border: '1px solid rgba(239, 68, 68, 0.2)' }}>{error}</div>}

      {tenants.length === 0 ? (
        <div className="card" style={{ padding: '4rem 2rem', textAlign: 'center' }}>
          <h3 style={{ color: 'var(--text-primary)', marginBottom: '0.5rem' }}>No tenants found</h3>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>The platform currently has no registered organizations.</p>
        </div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-container" style={{ border: 'none', borderRadius: 0 }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Organization</th>
                  <th>Domain</th>
                  <th>Plan</th>
                  <th>Status</th>
                  <th>Usage</th>
                  <th>Joined</th>
                </tr>
              </thead>
              <tbody>
                {tenants.map(tenant => (
                  <tr key={tenant.id}>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{tenant.name}</div>
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>
                      {tenant.subdomain}.saas.com
                    </td>
                    <td>
                      <span className={`badge badge-${tenant.subscriptionPlan === 'enterprise' ? 'primary' : tenant.subscriptionPlan === 'pro' ? 'info' : 'secondary'}`} style={{ textTransform: 'capitalize' }}>
                        {tenant.subscriptionPlan}
                      </span>
                    </td>
                    <td>
                      <span style={{ 
                        display: 'inline-flex', 
                        alignItems: 'center', 
                        gap: '0.375rem',
                        fontSize: '0.875rem',
                        color: tenant.status === 'active' ? 'var(--success)' : 'var(--text-secondary)',
                        fontWeight: 500
                      }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'currentColor' }}></span>
                        <span style={{ textTransform: 'capitalize' }}>{tenant.status}</span>
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
                        <div>Users: {tenant.userCount} / {tenant.maxUsers}</div>
                        <div>Projects: {tenant.projectCount} / {tenant.maxProjects}</div>
                      </div>
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{new Date(tenant.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default Tenants;
