alter type public.property_type add value if not exists 'garage';
alter type public.property_type add value if not exists 'parking_space';
alter type public.property_type add value if not exists 'warehouse';
alter type public.property_type add value if not exists 'industrial';
alter type public.property_type add value if not exists 'room';
alter type public.property_type add value if not exists 'auto_service';
alter type public.property_type add value if not exists 'commercial_complex';
alter type public.property_type add value if not exists 'salon';

-- A missing rent is displayed as a price on request. Sales retain a quoted price.
alter table public.listings
  alter column price drop not null,
  add constraint listings_sale_price_required check (type = 'rent' or price is not null),
  add constraint listings_sale_property_type check (
    type = 'rent' or property_type in ('apartment', 'house', 'plot', 'office', 'shop')
  );
