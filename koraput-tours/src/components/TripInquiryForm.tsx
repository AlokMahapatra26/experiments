import React, { useState } from 'react';
import { Calendar, CheckCircle2, MapPin, MessageCircle, Users } from 'lucide-react';
import { BRAND } from '../data/koraput';

interface TripInquiryFormProps {
  defaultPackage?: string;
  compact?: boolean;
}

export default function TripInquiryForm({
  defaultPackage = 'Koraput Scooty Ride (3D/2N)',
  compact = false,
}: TripInquiryFormProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [packageTitle, setPackageTitle] = useState(defaultPackage);
  const [travelDate, setTravelDate] = useState('');
  const [guests, setGuests] = useState(2);
  const [pickupPoint, setPickupPoint] = useState('Koraput Railway Station');
  const [stayTier, setStayTier] = useState('comfort');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ tripCode: string; whatsappUrl: string } | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    const name = customerName.trim();
    const phone = customerPhone.trim();
    const date = travelDate.trim();

    if (!name || !phone || !date) {
      setError('Name, phone, and travel date are required.');
      return;
    }

    setSubmitting(true);
    const tripCode = `KRP-${Math.floor(1000 + Math.random() * 9000)}`;
    const waText = [
      `Hi! I would like to plan a Koraput trip (${tripCode}).`,
      `• Name: ${name}`,
      `• Phone: ${phone}`,
      `• Package: ${packageTitle.trim() || 'Custom Koraput Trip'}`,
      `• Travel Date: ${date}`,
      `• Guests: ${Math.max(1, Number(guests) || 2)}`,
      `• Pickup: ${pickupPoint.trim() || 'Koraput'}`,
      `• Stay Preference: ${stayTier.trim() || 'comfort'}`,
      notes.trim() ? `• Notes: ${notes.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const whatsappUrl = `https://wa.me/${BRAND.whatsappNumber}?text=${encodeURIComponent(waText)}`;
    setResult({ tripCode, whatsappUrl });
    setSubmitting(false);
  }

  if (result) {
    return (
      <div className="bg-white border border-border-warm rounded-2xl p-6 sm:p-8 text-center">
        <div className="w-12 h-12 rounded-full bg-forest/10 text-forest flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-widest text-forest mb-1">
          Inquiry Saved · {result.tripCode}
        </p>
        <h3 className="font-serif text-3xl text-ink mb-2">We have your trip details</h3>
        <p className="text-sm text-ink-muted mb-6 max-w-md mx-auto">
          Tap below to send your pre-filled itinerary request directly to our Koraput host on WhatsApp for instant pricing and stay photos.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <a
            href={result.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-forest text-white text-sm font-semibold hover:bg-forest-light transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            Continue on WhatsApp
          </a>
          <button
            type="button"
            onClick={() => setResult(null)}
            className="px-5 py-3 rounded-full border border-border-warm text-sm font-medium text-ink-muted hover:text-ink"
          >
            Send Another Request
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`bg-white border border-border-warm rounded-2xl ${compact ? 'p-5' : 'p-6 sm:p-8'}`}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">
            Your Name *
          </label>
          <input
            type="text"
            required
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="e.g. Ananya Mohanty"
            className="w-full px-3.5 py-2.5 rounded-lg border border-border-warm bg-sand/40 text-sm focus:outline-none focus:border-forest"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">
            Phone / WhatsApp *
          </label>
          <input
            type="tel"
            required
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            placeholder="+91 78150 XXXXX"
            className="w-full px-3.5 py-2.5 rounded-lg border border-border-warm bg-sand/40 text-sm focus:outline-none focus:border-forest"
          />
        </div>

        {!compact && (
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">
              Package / Trip Type
            </label>
            <select
              value={packageTitle}
              onChange={(e) => setPackageTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-border-warm bg-sand/40 text-sm focus:outline-none focus:border-forest"
            >
              <option value="Koraput Scooty Ride (2D/1N)">
                Koraput Scooty Ride (2D/1N) — ₹2,999
              </option>
              <option value="Koraput Scooty Ride (3D/2N)">
                Koraput Scooty Ride (3D/2N) — ₹3,999
              </option>
              <option value="Koraput, Araku & Chitrakote (4D/3N)">
                Koraput, Araku & Chitrakote (4D/3N) — ₹5,599
              </option>
              <option value="Scooty / Bike Rental (₹15/km)">
                Scooty / Bike Rental (₹15/km)
              </option>
              <option value="24x7 Hotel + Pick & Drop Cab">
                24×7 Hotel + Pick & Drop Cab
              </option>
              <option value="Custom Koraput Trip">Custom Itinerary (Tell us in notes)</option>
            </select>
          </div>
        )}

        <div>
          <label className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">
            <Calendar className="w-3.5 h-3.5" /> Travel Date *
          </label>
          <input
            type="date"
            required
            value={travelDate}
            onChange={(e) => setTravelDate(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-border-warm bg-sand/40 text-sm focus:outline-none focus:border-forest"
          />
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">
            <Users className="w-3.5 h-3.5" /> Group Size
          </label>
          <input
            type="number"
            min={1}
            max={40}
            value={guests}
            onChange={(e) => setGuests(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-lg border border-border-warm bg-sand/40 text-sm focus:outline-none focus:border-forest"
          />
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">
            <MapPin className="w-3.5 h-3.5" /> Pickup Point
          </label>
          <select
            value={pickupPoint}
            onChange={(e) => setPickupPoint(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-border-warm bg-sand/40 text-sm focus:outline-none focus:border-forest"
          >
            <option value="Koraput Railway Station">Koraput Railway Station</option>
            <option value="Jeypore">Jeypore Town / Station</option>
            <option value="Visakhapatnam">Visakhapatnam (Vizag)</option>
            <option value="Self Drive / Already in Koraput">Already in Koraput</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">
            Stay Preference
          </label>
          <select
            value={stayTier}
            onChange={(e) => setStayTier(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-border-warm bg-sand/40 text-sm focus:outline-none focus:border-forest"
          >
            <option value="budget">Clean Budget Stay / Camp</option>
            <option value="comfort">Comfort Homestay / Hotel</option>
            <option value="premium">Premium Eco Resort</option>
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1.5">
            Notes (Optional)
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Traveling with kids/elders, celebrating an anniversary, or want a bonfire?"
            className="w-full px-3.5 py-2.5 rounded-lg border border-border-warm bg-sand/40 text-sm focus:outline-none focus:border-forest"
          />
        </div>
      </div>

      {error && <p className="mt-3 text-xs font-medium text-red-700">{error}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="mt-5 w-full py-3.5 px-6 rounded-full bg-terracotta text-white text-sm font-semibold hover:bg-terracotta-hover transition-colors disabled:opacity-60 cursor-pointer"
      >
        {submitting ? 'Saving your trip request...' : 'Get Custom Quote & WhatsApp Itinerary'}
      </button>
      <p className="text-[11px] text-ink-muted text-center mt-2.5">
        No advance payment needed to inquire. Direct response from our Koraput coordinator.
      </p>
    </form>
  );
}

