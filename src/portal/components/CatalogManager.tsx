import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api } from '../lib/api';

interface Category {
  id: number;
  name: string;
  slug: string;
  sort_order: number;
  is_active: number;
}

interface CatalogEvent {
  id: number;
  category_id: number;
  title: string;
  slug: string;
  description: string;
  rules: string;
  fee: number;
  fee_type: 'per_person' | 'per_team';
  min_team_size: number;
  max_team_size: number;
  capacity: number | null;
  waitlist_enabled: number;
  is_open: number;
  is_archived: number;
  event_date: string;
  venue: string;
}

interface CatalogPackage {
  id: number;
  name: string;
  slug: string;
  description: string;
  price: number;
  original_price: number;
  is_open: number;
  is_archived: number;
  event_ids: number[];
}

interface CatalogData {
  categories: Category[];
  events: CatalogEvent[];
  packages: CatalogPackage[];
}

interface EventDraft {
  title: string;
  slug: string;
  category_id: string;
  description: string;
  rules: string;
  fee: string;
  fee_type: 'per_person' | 'per_team';
  min_team_size: string;
  max_team_size: string;
  capacity: string;
  event_date: string;
  venue: string;
  is_open: boolean;
  is_archived: boolean;
}

interface PackageDraft {
  name: string;
  slug: string;
  description: string;
  price: string;
  original_price: string;
  event_ids: number[];
  is_open: boolean;
  is_archived: boolean;
}

function emptyEvent(categoryId = ''): EventDraft {
  return {
    title: '',
    slug: '',
    category_id: categoryId,
    description: '',
    rules: '',
    fee: '0',
    fee_type: 'per_person',
    min_team_size: '1',
    max_team_size: '1',
    capacity: '',
    event_date: '',
    venue: '',
    is_open: true,
    is_archived: false,
  };
}

function emptyPackage(): PackageDraft {
  return {
    name: '',
    slug: '',
    description: '',
    price: '0',
    original_price: '',
    event_ids: [],
    is_open: true,
    is_archived: false,
  };
}

export function CatalogManager() {
  const [catalog, setCatalog] = useState<CatalogData>({
    categories: [],
    events: [],
    packages: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [categoryName, setCategoryName] = useState('');
  const [categorySlug, setCategorySlug] = useState('');
  const [categoryOrder, setCategoryOrder] = useState('0');
  const [eventDraft, setEventDraft] = useState<EventDraft | null>(null);
  const [editingEventId, setEditingEventId] = useState<number | null>(null);
  const [packageDraft, setPackageDraft] = useState<PackageDraft | null>(null);
  const [editingPackageId, setEditingPackageId] = useState<number | null>(null);

  async function load() {
    setLoading(true);
    setError('');
    const result = await api<CatalogData>('/api/admin/catalog');
    setLoading(false);
    if (!result.ok || !result.data) {
      setError(result.error ?? 'Could not load catalog.');
      return;
    }
    setCatalog({
      categories: result.data.categories ?? [],
      events: result.data.events ?? [],
      packages: result.data.packages ?? [],
    });
  }

  useEffect(() => {
    void load();
  }, []);

  const filteredEvents = useMemo(
    () =>
      catalog.events.filter(
        (event) =>
          categoryFilter === 'all' ||
          event.category_id === Number(categoryFilter),
      ),
    [catalog.events, categoryFilter],
  );

  function editEvent(event: CatalogEvent) {
    setEditingEventId(event.id);
    setEventDraft({
      title: event.title,
      slug: event.slug,
      category_id: String(event.category_id),
      description: event.description ?? '',
      rules: event.rules ?? '',
      fee: String(event.fee),
      fee_type: event.fee_type,
      min_team_size: String(event.min_team_size),
      max_team_size: String(event.max_team_size),
      capacity: event.capacity === null ? '' : String(event.capacity),
      event_date: event.event_date ?? '',
      venue: event.venue ?? '',
      is_open: event.is_open === 1,
      is_archived: event.is_archived === 1,
    });
  }

  async function saveCategory(event: FormEvent) {
    event.preventDefault();
    setError('');
    setFeedback('');
    setBusy(true);
    const order = Number(categoryOrder);
    const result = await api('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify({
        name: categoryName,
        slug: categorySlug || undefined,
        sort_order: Number.isSafeInteger(order) ? order : 0,
      }),
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? 'Could not create category.');
      return;
    }
    setCategoryName('');
    setCategorySlug('');
    setCategoryOrder('0');
    setFeedback('Category created.');
    await load();
  }

  async function saveEvent(event: FormEvent) {
    event.preventDefault();
    if (!eventDraft) return;
    const fee = Number(eventDraft.fee);
    const minTeam = Number(eventDraft.min_team_size);
    const maxTeam = Number(eventDraft.max_team_size);
    const capacity = eventDraft.capacity.trim() ? Number(eventDraft.capacity) : null;
    const categoryId = Number(eventDraft.category_id);
    if (
      !eventDraft.title.trim() ||
      !Number.isInteger(categoryId) ||
      categoryId < 1 ||
      !Number.isSafeInteger(fee) ||
      fee < 0 ||
      !Number.isInteger(minTeam) ||
      !Number.isInteger(maxTeam) ||
      minTeam < 1 ||
      maxTeam < minTeam ||
      (capacity !== null && (!Number.isInteger(capacity) || capacity < 0))
    ) {
      setError('Enter a title, category, valid fee/team sizes, and a valid capacity.');
      return;
    }
    setError('');
    setFeedback('');
    setBusy(true);
    const payload = {
      title: eventDraft.title,
      slug: eventDraft.slug.trim() || undefined,
      category_id: categoryId,
      description: eventDraft.description,
      rules: eventDraft.rules,
      fee,
      fee_type: eventDraft.fee_type,
      min_team_size: minTeam,
      max_team_size: maxTeam,
      capacity,
      event_date: eventDraft.event_date,
      venue: eventDraft.venue,
      is_open: eventDraft.is_open,
      is_archived: eventDraft.is_archived,
    };
    const result = await api(
      editingEventId === null
        ? '/api/admin/events'
        : `/api/admin/events/${editingEventId}`,
      {
        method: editingEventId === null ? 'POST' : 'PATCH',
        body: JSON.stringify(payload),
      },
    );
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? 'Could not save event.');
      return;
    }
    setEventDraft(null);
    setEditingEventId(null);
    setFeedback(editingEventId === null ? 'Event created.' : 'Event updated.');
    await load();
  }

  async function updateEvent(event: CatalogEvent, changes: Partial<CatalogEvent>) {
    setError('');
    setFeedback('');
    const result = await api(`/api/admin/events/${event.id}`, {
      method: 'PATCH',
      body: JSON.stringify(changes),
    });
    if (!result.ok) {
      setError(result.error ?? 'Could not update event.');
      return;
    }
    setFeedback('Event status updated.');
    await load();
  }

  function editPackage(pkg: CatalogPackage) {
    setEditingPackageId(pkg.id);
    setPackageDraft({
      name: pkg.name,
      slug: pkg.slug,
      description: pkg.description ?? '',
      price: String(pkg.price),
      original_price: String(pkg.original_price),
      event_ids: pkg.event_ids ?? [],
      is_open: pkg.is_open === 1,
      is_archived: pkg.is_archived === 1,
    });
  }

  async function savePackage(event: FormEvent) {
    event.preventDefault();
    if (!packageDraft) return;
    const price = Number(packageDraft.price);
    const originalPrice = packageDraft.original_price.trim()
      ? Number(packageDraft.original_price)
      : undefined;
    if (
      !packageDraft.name.trim() ||
      !Number.isSafeInteger(price) ||
      price < 0 ||
      (originalPrice !== undefined &&
        (!Number.isSafeInteger(originalPrice) || originalPrice < 0))
    ) {
      setError('Enter a package name and valid non-negative prices.');
      return;
    }
    setError('');
    setFeedback('');
    setBusy(true);
    const payload = {
      name: packageDraft.name,
      slug: packageDraft.slug.trim() || undefined,
      description: packageDraft.description,
      price,
      original_price: originalPrice,
      event_ids: packageDraft.event_ids,
      is_open: packageDraft.is_open,
      is_archived: packageDraft.is_archived,
    };
    const result = await api(
      editingPackageId === null
        ? '/api/admin/packages'
        : `/api/admin/packages/${editingPackageId}`,
      {
        method: editingPackageId === null ? 'POST' : 'PATCH',
        body: JSON.stringify(payload),
      },
    );
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? 'Could not save package.');
      return;
    }
    setPackageDraft(null);
    setEditingPackageId(null);
    setFeedback(editingPackageId === null ? 'Package created.' : 'Package updated.');
    await load();
  }

  async function updatePackage(pkg: CatalogPackage, changes: Partial<CatalogPackage>) {
    setError('');
    setFeedback('');
    const result = await api(`/api/admin/packages/${pkg.id}`, {
      method: 'PATCH',
      body: JSON.stringify(changes),
    });
    if (!result.ok) {
      setError(result.error ?? 'Could not update package.');
      return;
    }
    setFeedback('Package status updated.');
    await load();
  }

  function togglePackageEvent(eventId: number) {
    setPackageDraft((current) => {
      if (!current) return current;
      const selected = current.event_ids.includes(eventId);
      return {
        ...current,
        event_ids: selected
          ? current.event_ids.filter((id) => id !== eventId)
          : [...current.event_ids, eventId],
      };
    });
  }

  if (loading) {
    return <p className="rounded-xl border border-slate-800 bg-slate-900 p-5 text-slate-300">Loading catalog...</p>;
  }

  return (
    <div className="space-y-6">
      {error && <p role="alert" className="rounded-lg border border-red-800 bg-red-950/50 px-3 py-2 text-sm text-red-200">{error}</p>}
      {feedback && <p role="status" className="rounded-lg border border-emerald-800 bg-emerald-950/50 px-3 py-2 text-sm text-emerald-200">{feedback}</p>}

      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
        <h2 className="text-xl font-semibold">Categories</h2>
        <form className="mt-4 grid gap-3 sm:grid-cols-[2fr_2fr_1fr_auto]" onSubmit={(event) => void saveCategory(event)}>
          <label className="text-sm text-slate-300">Name
            <input required value={categoryName} onChange={(event) => setCategoryName(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3" />
          </label>
          <label className="text-sm text-slate-300">Slug (optional)
            <input value={categorySlug} onChange={(event) => setCategorySlug(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3" />
          </label>
          <label className="text-sm text-slate-300">Sort order
            <input type="number" step="1" value={categoryOrder} onChange={(event) => setCategoryOrder(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3" />
          </label>
          <button type="submit" disabled={busy} className="min-h-11 self-end rounded-lg border border-amber-600 px-4 py-2 font-semibold text-amber-200 disabled:opacity-60">Add Category</button>
        </form>
        <div className="mt-4 flex flex-wrap gap-2">
          {catalog.categories.map((category) => (
            <span key={category.id} className="rounded-full border border-slate-700 px-3 py-1 text-sm text-slate-300">
              {category.name} <span className="text-slate-500">({category.slug})</span>
            </span>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">Events</h2>
            <label className="mt-3 block text-sm text-slate-300">
              Browse category
              <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className="mt-1 min-h-11 rounded-lg border border-slate-700 bg-slate-950 px-3">
                <option value="all">All categories</option>
                {catalog.categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </label>
          </div>
          <button type="button" onClick={() => { setEditingEventId(null); setEventDraft(emptyEvent(categoryFilter === 'all' ? String(catalog.categories[0]?.id ?? '') : categoryFilter)); }} className="min-h-11 rounded-lg bg-amber-400 px-4 py-2 font-semibold text-slate-950">
            Add Event
          </button>
        </div>
        {eventDraft && (
          <form className="mt-5 grid gap-4 rounded-xl border border-amber-800/70 bg-slate-950/50 p-4 sm:grid-cols-2" onSubmit={(event) => void saveEvent(event)}>
            <h3 className="text-lg font-semibold text-amber-200 sm:col-span-2">{editingEventId === null ? 'New Event' : 'Edit Event'}</h3>
            <label className="text-sm text-slate-300">Title
              <input required value={eventDraft.title} onChange={(event) => setEventDraft({ ...eventDraft, title: event.target.value })} className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3" />
            </label>
            <label className="text-sm text-slate-300">Slug (optional)
              <input value={eventDraft.slug} onChange={(event) => setEventDraft({ ...eventDraft, slug: event.target.value })} className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3" />
            </label>
            <label className="text-sm text-slate-300">Category
              <select required value={eventDraft.category_id} onChange={(event) => setEventDraft({ ...eventDraft, category_id: event.target.value })} className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3">
                <option value="">Select category</option>
                {catalog.categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </label>
            <label className="text-sm text-slate-300">Fee
              <input type="number" min="0" step="1" value={eventDraft.fee} onChange={(event) => setEventDraft({ ...eventDraft, fee: event.target.value })} className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3" />
            </label>
            <label className="text-sm text-slate-300">Fee type
              <select value={eventDraft.fee_type} onChange={(event) => setEventDraft({ ...eventDraft, fee_type: event.target.value as EventDraft['fee_type'] })} className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3">
                <option value="per_person">Per person</option>
                <option value="per_team">Per team</option>
              </select>
            </label>
            <label className="text-sm text-slate-300">Minimum team size
              <input type="number" min="1" step="1" value={eventDraft.min_team_size} onChange={(event) => setEventDraft({ ...eventDraft, min_team_size: event.target.value })} className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3" />
            </label>
            <label className="text-sm text-slate-300">Maximum team size
              <input type="number" min="1" step="1" value={eventDraft.max_team_size} onChange={(event) => setEventDraft({ ...eventDraft, max_team_size: event.target.value })} className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3" />
            </label>
            <label className="text-sm text-slate-300">Capacity (blank for unlimited)
              <input type="number" min="0" step="1" value={eventDraft.capacity} onChange={(event) => setEventDraft({ ...eventDraft, capacity: event.target.value })} className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3" />
            </label>
            <label className="text-sm text-slate-300">Event date
              <input value={eventDraft.event_date} onChange={(event) => setEventDraft({ ...eventDraft, event_date: event.target.value })} className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3" />
            </label>
            <label className="text-sm text-slate-300">Venue
              <input value={eventDraft.venue} onChange={(event) => setEventDraft({ ...eventDraft, venue: event.target.value })} className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3" />
            </label>
            <label className="text-sm text-slate-300 sm:col-span-2">Description
              <textarea rows={2} value={eventDraft.description} onChange={(event) => setEventDraft({ ...eventDraft, description: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2" />
            </label>
            <label className="text-sm text-slate-300 sm:col-span-2">Rules
              <textarea rows={2} value={eventDraft.rules} onChange={(event) => setEventDraft({ ...eventDraft, rules: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2" />
            </label>
            <div className="flex flex-wrap gap-4 sm:col-span-2">
              <BooleanCheckbox label="Open for registration" checked={eventDraft.is_open} onChange={(checked) => setEventDraft({ ...eventDraft, is_open: checked })} />
              <BooleanCheckbox label="Archived" checked={eventDraft.is_archived} onChange={(checked) => setEventDraft({ ...eventDraft, is_archived: checked })} />
            </div>
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <button type="submit" disabled={busy} className="min-h-11 rounded-lg bg-amber-400 px-4 py-2 font-semibold text-slate-950 disabled:opacity-60">{busy ? 'Saving...' : 'Save Event'}</button>
              <button type="button" onClick={() => { setEventDraft(null); setEditingEventId(null); }} className="min-h-11 rounded-lg border border-slate-600 px-4 py-2">Cancel</button>
            </div>
          </form>
        )}
        <div className="mt-5 space-y-3">
          {filteredEvents.map((event) => {
            const category = catalog.categories.find((item) => item.id === event.category_id);
            return (
              <article key={event.id} className="grid gap-3 rounded-xl border border-slate-800 p-4 lg:grid-cols-[1fr_auto] lg:items-start">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold">{event.title}</h3>
                    <StatusBadge active={event.is_open === 1} label={event.is_open === 1 ? 'Open' : 'Closed'} />
                    {event.is_archived === 1 && <StatusBadge active={false} label="Archived" />}
                  </div>
                  <p className="mt-1 text-sm text-slate-400">{category?.name ?? 'Unknown category'} · {event.slug}</p>
                  <p className="mt-1 text-sm text-slate-300">
                    Fee {event.fee} ({event.fee_type.replace('_', ' ')}) · Team {event.min_team_size}-{event.max_team_size} · Capacity {event.capacity ?? 'Unlimited'}
                  </p>
                  <p className="mt-1 text-sm text-slate-400">{event.event_date || 'Date TBA'} · {event.venue || 'Venue TBA'}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => editEvent(event)} className="min-h-10 rounded-lg border border-slate-600 px-3 py-2 text-sm">Edit</button>
                  <button type="button" onClick={() => void updateEvent(event, { is_open: event.is_open === 1 ? 0 : 1 })} className="min-h-10 rounded-lg border border-emerald-700 px-3 py-2 text-sm text-emerald-200">{event.is_open === 1 ? 'Close' : 'Open'}</button>
                  <button type="button" onClick={() => void updateEvent(event, { is_archived: event.is_archived === 1 ? 0 : 1 })} className="min-h-10 rounded-lg border border-red-800 px-3 py-2 text-sm text-red-200">{event.is_archived === 1 ? 'Unarchive' : 'Archive'}</button>
                </div>
              </article>
            );
          })}
          {filteredEvents.length === 0 && <p className="text-sm text-slate-400">No events in this category.</p>}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">Packages</h2>
            <p className="mt-1 text-sm text-slate-400">Combine events and manage package pricing.</p>
          </div>
          <button type="button" onClick={() => { setEditingPackageId(null); setPackageDraft(emptyPackage()); }} className="min-h-11 rounded-lg bg-amber-400 px-4 py-2 font-semibold text-slate-950">Create Package</button>
        </div>
        {packageDraft && (
          <form className="mt-5 grid gap-4 rounded-xl border border-amber-800/70 bg-slate-950/50 p-4 sm:grid-cols-2" onSubmit={(event) => void savePackage(event)}>
            <h3 className="text-lg font-semibold text-amber-200 sm:col-span-2">{editingPackageId === null ? 'New Package' : 'Edit Package'}</h3>
            <label className="text-sm text-slate-300">Name
              <input required value={packageDraft.name} onChange={(event) => setPackageDraft({ ...packageDraft, name: event.target.value })} className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3" />
            </label>
            <label className="text-sm text-slate-300">Slug (optional)
              <input value={packageDraft.slug} onChange={(event) => setPackageDraft({ ...packageDraft, slug: event.target.value })} className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3" />
            </label>
            <label className="text-sm text-slate-300">Package price
              <input type="number" min="0" step="1" value={packageDraft.price} onChange={(event) => setPackageDraft({ ...packageDraft, price: event.target.value })} className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3" />
            </label>
            <label className="text-sm text-slate-300">Original price
              <input type="number" min="0" step="1" value={packageDraft.original_price} onChange={(event) => setPackageDraft({ ...packageDraft, original_price: event.target.value })} className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3" />
            </label>
            <label className="text-sm text-slate-300 sm:col-span-2">Description
              <textarea rows={2} value={packageDraft.description} onChange={(event) => setPackageDraft({ ...packageDraft, description: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2" />
            </label>
            <fieldset className="rounded-xl border border-slate-700 p-3 sm:col-span-2">
              <legend className="px-1 text-sm font-semibold">Included events</legend>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {catalog.events.map((event) => (
                  <label key={event.id} className="flex min-h-11 items-center gap-3 rounded-lg border border-slate-800 px-3 py-2 text-sm">
                    <input type="checkbox" checked={packageDraft.event_ids.includes(event.id)} onChange={() => togglePackageEvent(event.id)} className="h-5 w-5 accent-amber-400" />
                    <span>{event.title}{event.is_archived === 1 ? ' (Archived)' : ''}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="flex flex-wrap gap-4 sm:col-span-2">
              <BooleanCheckbox label="Open for sale" checked={packageDraft.is_open} onChange={(checked) => setPackageDraft({ ...packageDraft, is_open: checked })} />
              <BooleanCheckbox label="Archived" checked={packageDraft.is_archived} onChange={(checked) => setPackageDraft({ ...packageDraft, is_archived: checked })} />
            </div>
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <button type="submit" disabled={busy} className="min-h-11 rounded-lg bg-amber-400 px-4 py-2 font-semibold text-slate-950 disabled:opacity-60">{busy ? 'Saving...' : 'Save Package'}</button>
              <button type="button" onClick={() => { setPackageDraft(null); setEditingPackageId(null); }} className="min-h-11 rounded-lg border border-slate-600 px-4 py-2">Cancel</button>
            </div>
          </form>
        )}
        <div className="mt-5 space-y-3">
          {catalog.packages.map((pkg) => (
            <article key={pkg.id} className="grid gap-3 rounded-xl border border-slate-800 p-4 lg:grid-cols-[1fr_auto] lg:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">{pkg.name}</h3>
                  <StatusBadge active={pkg.is_open === 1} label={pkg.is_open === 1 ? 'Open' : 'Closed'} />
                  {pkg.is_archived === 1 && <StatusBadge active={false} label="Archived" />}
                </div>
                <p className="mt-1 text-sm text-slate-400">{pkg.slug} · Price {pkg.price} · Original {pkg.original_price}</p>
                <p className="mt-1 text-sm text-slate-300">
                  Events: {pkg.event_ids.map((id) => catalog.events.find((event) => event.id === id)?.title ?? `#${id}`).join(', ') || 'None'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => editPackage(pkg)} className="min-h-10 rounded-lg border border-slate-600 px-3 py-2 text-sm">Edit</button>
                <button type="button" onClick={() => void updatePackage(pkg, { is_open: pkg.is_open === 1 ? 0 : 1 })} className="min-h-10 rounded-lg border border-emerald-700 px-3 py-2 text-sm text-emerald-200">{pkg.is_open === 1 ? 'Close' : 'Open'}</button>
                <button type="button" onClick={() => void updatePackage(pkg, { is_archived: pkg.is_archived === 1 ? 0 : 1 })} className="min-h-10 rounded-lg border border-red-800 px-3 py-2 text-sm text-red-200">{pkg.is_archived === 1 ? 'Unarchive' : 'Archive'}</button>
              </div>
            </article>
          ))}
          {catalog.packages.length === 0 && <p className="text-sm text-slate-400">No packages found.</p>}
        </div>
      </section>
    </div>
  );
}

function BooleanCheckbox({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 items-center gap-3 text-sm text-slate-300">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="h-5 w-5 accent-amber-400" />
      {label}
    </label>
  );
}

function StatusBadge({ active, label }: { active: boolean; label: string }) {
  return (
    <span className={`rounded-full px-2 py-1 text-xs ${active ? 'bg-emerald-900 text-emerald-200' : 'bg-slate-800 text-slate-300'}`}>
      {label}
    </span>
  );
}
