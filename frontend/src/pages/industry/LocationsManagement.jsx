import React, { useState, useEffect } from 'react';
import { MapPin, Plus, Users, Archive, Edit2, Building } from 'lucide-react';
import { industryAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import LoadingState from '../../components/ui/LoadingState';

const LOCATION_TYPES = [
  { value: 'office', label: 'Office / Tech Hub' },
  { value: 'store', label: 'Retail Store / Outlet' },
  { value: 'wing', label: 'Hospital Wing / Clinic' },
  { value: 'plant', label: 'Manufacturing Plant / Line' },
  { value: 'branch', label: 'Banking Branch' },
  { value: 'warehouse', label: 'Logistics Warehouse' },
  { value: 'site', label: 'Construction Project Site' },
  { value: 'campus', label: 'Academic Campus / Block' },
];

export default function LocationsManagement() {
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingLoc, setEditingLoc] = useState(null);
  const [form, setForm] = useState({
    name: '',
    code: '',
    location_type: 'office',
    city: '',
    state: '',
    address: '',
    capacity: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const { industryConfig, hasPermission } = useAuth();
  const toast = useToast();
  const canManage = hasPermission('locations.manage');
  const unitTitle = industryConfig?.terminology?.unit_plural || 'Locations & Operational Units';

  const loadLocations = async () => {
    try {
      setLoading(true);
      const res = await industryAPI.getLocations();
      setLocations(res.data.locations || []);
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to load locations');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLocations();
  }, []);

  const openModal = (loc = null) => {
    setEditingLoc(loc);
    if (loc) {
      setForm({
        name: loc.name || '',
        code: loc.code || '',
        location_type: loc.location_type || 'office',
        city: loc.city || '',
        state: loc.state || '',
        address: loc.address || '',
        capacity: loc.capacity || '',
      });
    } else {
      setForm({ name: '', code: '', location_type: 'office', city: '', state: '', address: '', capacity: '' });
    }
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.code.trim()) {
      toast.warning('Name and Code are required');
      return;
    }
    try {
      setSubmitting(true);
      if (editingLoc) {
        await industryAPI.updateLocation(editingLoc.id, form);
        toast.success('Location updated.');
      } else {
        await industryAPI.createLocation(form);
        toast.success('Location created.');
      }
      setModalOpen(false);
      await loadLocations();
    } catch (err) {
      toast.error(err.formattedMessage || 'Save failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleArchive = async (loc) => {
    try {
      await industryAPI.archiveLocation(loc.id);
      toast.success(`'${loc.name}' archived.`);
      await loadLocations();
    } catch (err) {
      toast.error(err.formattedMessage || 'Archive failed');
    }
  };

  if (loading) return <LoadingState message={`Loading ${unitTitle}...`} />;

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-heading font-extrabold text-2xl text-charcoal-900 dark:text-ivory flex items-center gap-2">
            <MapPin className="w-6 h-6 text-[#138A83]" />
            <span>{unitTitle}</span>
          </h2>
          <p className="text-xs text-muted mt-1">
            Manage physical locations, branches, stores, plants, wings, or project sites scoped to your company
          </p>
        </div>
        {canManage && (
          <Button variant="primary" size="sm" onClick={() => openModal()} icon={Plus}>
            Add Unit / Location
          </Button>
        )}
      </div>

      {locations.length === 0 ? (
        <Card className="p-10 text-center text-muted text-sm">
          No operational units added yet. Click &ldquo;Add Unit / Location&rdquo; to create your first branch, store, site, or hub.
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {locations.map((loc) => (
            <Card key={loc.id} className="p-5 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#356AE6]/10 text-[#356AE6] dark:text-[#7AA2FF]">
                      {loc.code} • {loc.location_type?.toUpperCase()}
                    </span>
                    <h3 className="font-heading font-bold text-base text-charcoal-900 dark:text-ivory mt-2">
                      {loc.name}
                    </h3>
                  </div>
                  <Building className="w-5 h-5 text-[#138A83] shrink-0" />
                </div>

                <p className="text-xs text-muted mt-2">
                  {[loc.city, loc.state].filter(Boolean).join(', ') || 'Location address pending'}
                </p>
                {loc.address && <p className="text-[11px] text-muted mt-1 line-clamp-2">{loc.address}</p>}
              </div>

              <div className="pt-3 border-t border-canvas-border dark:border-charcoal-700 flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5 font-mono text-charcoal-800 dark:text-ivory">
                  <Users className="w-3.5 h-3.5 text-[#138A83]" />
                  <span>
                    {loc.employee_count || 0} {loc.capacity ? `/ ${loc.capacity} cap` : 'assigned'}
                  </span>
                </div>
                {canManage && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openModal(loc)}
                      className="p-1.5 rounded-lg hover:bg-ivory-200 dark:hover:bg-charcoal-700 text-muted hover:text-charcoal-900 dark:hover:text-ivory"
                      title="Edit"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleArchive(loc)}
                      className="p-1.5 rounded-lg hover:bg-coral/10 text-coral"
                      title="Archive"
                    >
                      <Archive className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {modalOpen && (
        <Modal
          isOpen={true}
          onClose={() => setModalOpen(false)}
          title={editingLoc ? `Edit Location: ${editingLoc.name}` : 'Create Operational Unit / Location'}
        >
          <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Unit Name *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Bengaluru Flagship Store"
                  className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Code *</label>
                <input
                  type="text"
                  required
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  placeholder="e.g. BLR-01"
                  className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Unit Type</label>
                <select
                  value={form.location_type}
                  onChange={(e) => setForm({ ...form, location_type: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
                >
                  {LOCATION_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Staff Capacity</label>
                <input
                  type="number"
                  value={form.capacity}
                  onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                  placeholder="100"
                  className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="City"
                className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
              />
              <input
                type="text"
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                placeholder="State"
                className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
              />
            </div>

            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Full Street Address"
              className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm" loading={submitting}>Save Location</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
