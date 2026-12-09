-- Гараж и паркомясто вече могат да се обявяват и за продажба, не само
-- под наем. Останалите видове (склад, стая, салон…) остават само за наем.
alter table public.listings
  drop constraint if exists listings_sale_property_type,
  add constraint listings_sale_property_type check (
    type = 'rent'
    or property_type in (
      'apartment', 'house', 'plot', 'office', 'shop', 'garage', 'parking_space'
    )
  );
