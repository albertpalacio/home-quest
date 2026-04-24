insert into public.quest_templates (
  slug,
  title,
  description,
  category,
  tier,
  difficulty,
  xp,
  time_estimate,
  money_saved_estimate,
  cost_estimate,
  safety_note,
  cadence,
  source,
  is_active,
  required_features,
  climate_zones
)
values
  -- 8 quick jobs
  ('replace-hvac-filter', 'Replace HVAC Return Filter', 'Swap the return-air filter to improve airflow and efficiency.', 'hvac', 'quick_job', 1, 40, '20-30 minutes', 80, '$10-$25', 'Turn system off before opening return grille.', 'monthly', 'starter_pack_v1', true, '{}'::text[], '{hot_humid,mixed_humid,mixed_dry,cold}'::text[]),
  ('clean-dryer-vent', 'Clean Dryer Vent Exit', 'Remove lint buildup at vent termination and behind dryer.', 'interior', 'quick_job', 2, 45, '30-45 minutes', 120, '$0-$20', 'Unplug dryer and wear a dust mask.', 'quarterly', 'starter_pack_v1', true, '{}'::text[], '{hot_humid,mixed_humid,mixed_dry,cold,marine}'::text[]),
  ('test-gfci-outlets', 'Test GFCI Outlets', 'Verify kitchen, bath, garage, and exterior GFCIs trip and reset.', 'electrical', 'quick_job', 1, 35, '15-30 minutes', 60, '$0', 'Do not work on open wiring.', 'quarterly', 'starter_pack_v1', true, '{}'::text[], '{hot_humid,mixed_humid,mixed_dry,cold,marine}'::text[]),
  ('flush-water-heater', 'Flush Water Heater Sediment', 'Drain a few gallons to reduce sediment buildup.', 'plumbing', 'quick_job', 2, 55, '45-60 minutes', 150, '$0-$15', 'Water may be hot; use gloves and caution.', 'semiannual', 'starter_pack_v1', true, '{}'::text[], '{hot_humid,mixed_humid,mixed_dry,cold}'::text[]),
  ('pool-skimmer-basket', 'Clean Pool Skimmer Basket', 'Clear debris to protect pump flow and water quality.', 'pool', 'quick_job', 1, 30, '10-20 minutes', 40, '$0', 'Shut off pump before opening basket lid.', 'monthly', 'starter_pack_v1', true, '{pool}'::text[], '{hot_humid,hot_dry,marine}'::text[]),
  ('tighten-loose-doorknobs', 'Tighten Loose Doorknobs', 'Snug up common loose knobs/handles throughout the home.', 'interior', 'quick_job', 1, 25, '20-40 minutes', 35, '$0-$10', 'Use hand tools only; avoid overtightening.', null, 'starter_pack_v1', true, '{}'::text[], '{}'::text[]),
  ('clean-gutters-spot-check', 'Spot Clean Gutters and Downspouts', 'Remove visible blockages and check downspout flow.', 'roof', 'quick_job', 2, 50, '45-60 minutes', 140, '$0-$30', 'Use stable ladder and a helper.', 'quarterly', 'starter_pack_v1', true, '{}'::text[], '{mixed_humid,mixed_dry,cold,marine}'::text[]),
  ('check-smoke-co-detectors', 'Check Smoke & CO Detectors', 'Test alarms and replace batteries as needed.', 'safety', 'quick_job', 1, 35, '20-30 minutes', 100, '$10-$25', 'Follow manufacturer replacement intervals.', 'semiannual', 'starter_pack_v1', true, '{}'::text[], '{hot_humid,mixed_humid,mixed_dry,cold,marine}'::text[]),

  -- 10 weekend jobs
  ('reseal-bathtub-caulk', 'Reseal Bathtub Caulk', 'Remove failed caulk and apply mildew-resistant bead.', 'bathroom', 'weekend_job', 2, 90, '2-3 hours', 180, '$20-$40', 'Ventilate and wear nitrile gloves.', 'annual', 'starter_pack_v1', true, '{}'::text[], '{hot_humid,mixed_humid,marine}'::text[]),
  ('power-wash-siding', 'Power Wash Siding', 'Clean siding, trim, and mildew buildup.', 'exterior', 'weekend_job', 2, 85, '2-4 hours', 200, '$40-$80', 'Avoid spraying directly into vents or seams.', 'annual', 'starter_pack_v1', true, '{}'::text[], '{hot_humid,mixed_humid,marine}'::text[]),
  ('mulch-foundation-beds', 'Refresh Foundation Mulch Beds', 'Re-edge and re-mulch beds around the home.', 'yard', 'weekend_job', 2, 75, '2-3 hours', 120, '$60-$150', 'Keep mulch away from siding contact.', 'annual', 'starter_pack_v1', true, '{}'::text[], '{hot_humid,mixed_humid,mixed_dry,cold}'::text[]),
  ('garage-organization-reset', 'Garage Organization Reset', 'Declutter, zone tools, and improve storage access.', 'garage', 'weekend_job', 2, 80, '3-4 hours', 90, '$30-$150', 'Lift safely and anchor overhead storage.', null, 'starter_pack_v1', true, '{garage}'::text[], '{}'::text[]),
  ('replace-toilet-flapper', 'Replace Toilet Flapper', 'Stop phantom flushing by replacing worn flapper.', 'plumbing', 'weekend_job', 2, 70, '2 hours', 120, '$10-$25', 'Turn off supply valve before removal.', null, 'starter_pack_v1', true, '{}'::text[], '{}'::text[]),
  ('install-smart-thermostat', 'Install Smart Thermostat', 'Swap thermostat and configure scheduling/app.', 'hvac', 'weekend_job', 3, 95, '2-3 hours', 180, '$120-$180', 'Power off HVAC breaker before wiring.', null, 'starter_pack_v1', true, '{}'::text[], '{hot_humid,mixed_humid,mixed_dry,cold,marine}'::text[]),
  ('touch-up-interior-paint', 'Touch Up Interior Paint', 'Patch nail holes and refresh scuffed wall areas.', 'interior', 'weekend_job', 2, 70, '2-4 hours', 100, '$25-$80', 'Use drop cloths and adequate ventilation.', null, 'starter_pack_v1', true, '{}'::text[], '{}'::text[]),
  ('regrout-shower-tiles', 'Regrout Shower Tile Joints', 'Renew failing grout to reduce moisture intrusion.', 'bathroom', 'weekend_job', 3, 105, '3-4 hours', 220, '$40-$120', 'Use eye protection when removing grout.', null, 'starter_pack_v1', true, '{}'::text[], '{hot_humid,mixed_humid,marine}'::text[]),
  ('pool-filter-deep-clean', 'Deep Clean Pool Filter', 'Backwash or disassemble and clean filter media.', 'pool', 'weekend_job', 3, 90, '2-3 hours', 160, '$20-$90', 'Depressurize filter system before opening.', 'quarterly', 'starter_pack_v1', true, '{pool}'::text[], '{hot_humid,hot_dry,marine}'::text[]),
  ('attic-air-sealing', 'Attic Air Sealing Pass', 'Seal top-plate and penetrations to reduce air leakage.', 'hvac', 'weekend_job', 3, 110, '3-4 hours', 260, '$40-$150', 'Wear respirator, gloves, and headlamp.', null, 'starter_pack_v1', true, '{attic}'::text[], '{cold,mixed_humid,mixed_dry}'::text[]),

  -- 6 big jobs
  ('replace-deck-boards', 'Replace Weathered Deck Boards', 'Remove damaged decking and install new boards.', 'exterior', 'big_job', 4, 180, '2-3 days', 450, '$200-$600', 'Inspect framing and use eye/hearing protection.', null, 'starter_pack_v1', true, '{deck}'::text[], '{mixed_humid,mixed_dry,cold,marine}'::text[]),
  ('install-french-drain', 'Install Backyard French Drain', 'Trench, pipe, and gravel drain to redirect water.', 'yard', 'big_job', 5, 220, '2-4 days', 900, '$300-$1200', 'Call utility locate before digging.', null, 'starter_pack_v1', true, '{}'::text[], '{hot_humid,mixed_humid,marine}'::text[]),
  ('replace-water-heater', 'Replace Water Heater', 'Remove old tank and install new unit to code.', 'plumbing', 'big_job', 4, 200, '1-2 days', 800, '$600-$1800', 'Gas/electrical connections may require permit.', null, 'starter_pack_v1', true, '{}'::text[], '{}'::text[]),
  ('mini-split-install-plan', 'DIY Mini-Split Install Project', 'Mount indoor/outdoor units and commission system.', 'hvac', 'big_job', 5, 240, '2-4 days', 1500, '$1400-$3500', 'Follow vacuum and refrigerant handling requirements.', null, 'starter_pack_v1', true, '{}'::text[], '{hot_humid,hot_dry,mixed_humid,mixed_dry}'::text[]),
  ('garage-epoxy-floor', 'Coat Garage Floor with Epoxy', 'Prep concrete and apply multi-coat epoxy system.', 'garage', 'big_job', 4, 175, '2-3 days', 500, '$250-$900', 'Ventilate well and wear respirator.', null, 'starter_pack_v1', true, '{garage}'::text[], '{hot_humid,mixed_humid,mixed_dry,cold}'::text[]),
  ('full-roof-shingle-section-repair', 'Major Roof Section Reshingle', 'Strip and reshingle a damaged roof section.', 'roof', 'big_job', 5, 260, '2-4 days', 1600, '$700-$2800', 'Fall protection is mandatory.', null, 'starter_pack_v1', true, '{}'::text[], '{mixed_humid,mixed_dry,cold,marine}'::text[]),

  -- 4 investigate tasks
  ('track-high-water-bill', 'Investigate High Water Bill', 'Run leak checks and fixture isolation to find hidden use.', 'plumbing', 'investigate', 2, 80, '1-2 hours', 220, '$0-$20', 'Watch for hot water and slippery surfaces.', null, 'starter_pack_v1', true, '{}'::text[], '{}'::text[]),
  ('diagnose-flickering-lights', 'Diagnose Flickering Lights', 'Narrow down load, circuit, and fixture root causes.', 'electrical', 'investigate', 3, 95, '1-2 hours', 180, '$0-$30', 'Do not open panel covers unless qualified.', null, 'starter_pack_v1', true, '{}'::text[], '{}'::text[]),
  ('trace-musty-odor-bathroom', 'Trace Musty Bathroom Odor', 'Inspect ventilation, grout, and hidden moisture points.', 'bathroom', 'investigate', 2, 85, '1-2 hours', 200, '$0-$40', 'Use mask and gloves in mold-prone areas.', null, 'starter_pack_v1', true, '{}'::text[], '{hot_humid,mixed_humid,marine}'::text[]),
  ('inspect-foundation-cracks', 'Inspect Foundation Crack Patterns', 'Map crack width and movement indicators before repair.', 'exterior', 'investigate', 3, 100, '1-3 hours', 300, '$0-$25', 'Do not enter unsafe crawlspaces alone.', null, 'starter_pack_v1', true, '{}'::text[], '{mixed_humid,mixed_dry,cold}'::text[]),

  -- 2 hire a pro tasks
  ('electrical-bonding-upgrade', 'Hire Pro: Electrical Bonding Upgrade', 'Bring service bonding and grounding up to current code.', 'electrical', 'hire_pro', 5, 140, 'Pro estimate + 1 day work', 900, '$800-$2500', 'Licensed electrician required.', null, 'starter_pack_v1', true, '{}'::text[], '{}'::text[]),
  ('roof-replacement-consult', 'Hire Pro: Full Roof Replacement', 'Obtain bids, compare systems, and schedule roof replacement.', 'roof', 'hire_pro', 5, 160, '1-2 weeks planning + install', 3000, '$9000-$25000', 'Use licensed and insured roofing contractor.', null, 'starter_pack_v1', true, '{}'::text[], '{hot_humid,mixed_humid,mixed_dry,cold,marine}'::text[]);

insert into public.quest_template_materials (template_id, "order", name, price_text, retailer, url)
select qt.id, m.ord, m.name, m.price_text, m.retailer, m.url
from public.quest_templates qt
join (
  values
    ('replace-hvac-filter', 1, 'MERV 8-11 filter', '$12-$24', 'Home center', null),
    ('clean-dryer-vent', 1, 'Dryer vent brush kit', '$15-$25', 'Hardware store', null),
    ('test-gfci-outlets', 1, 'Outlet tester with GFCI button', '$10-$18', 'Hardware store', null),
    ('flush-water-heater', 1, 'Garden hose', '$12-$20', 'Home center', null),
    ('pool-skimmer-basket', 1, 'Leaf scoop net', '$10-$25', 'Pool store', null),
    ('tighten-loose-doorknobs', 1, 'Multi-bit screwdriver', '$8-$20', 'Hardware store', null),
    ('clean-gutters-spot-check', 1, 'Gutter scoop', '$8-$15', 'Home center', null),
    ('check-smoke-co-detectors', 1, 'AA/9V batteries', '$12-$25', 'Grocery', null),
    ('reseal-bathtub-caulk', 1, 'Mildew-resistant silicone caulk', '$8-$14', 'Home center', null),
    ('power-wash-siding', 1, 'Siding-safe detergent', '$15-$30', 'Home center', null),
    ('mulch-foundation-beds', 1, 'Mulch bags', '$3-$7 each', 'Garden center', null),
    ('garage-organization-reset', 1, 'Wall hooks and bins', '$30-$120', 'Home center', null),
    ('replace-toilet-flapper', 1, 'Universal toilet flapper', '$8-$15', 'Hardware store', null),
    ('install-smart-thermostat', 1, 'Smart thermostat kit', '$120-$180', 'Electronics store', null),
    ('touch-up-interior-paint', 1, 'Sample paint + spackle', '$20-$45', 'Paint store', null),
    ('regrout-shower-tiles', 1, 'Polymer grout', '$15-$35', 'Tile store', null),
    ('pool-filter-deep-clean', 1, 'Filter cleaner', '$15-$30', 'Pool store', null),
    ('attic-air-sealing', 1, 'Fire-rated spray foam', '$10-$18', 'Home center', null),
    ('replace-deck-boards', 1, 'Pressure-treated deck boards', '$180-$450', 'Lumber yard', null),
    ('install-french-drain', 1, 'Perforated drain pipe + gravel', '$200-$700', 'Landscape supply', null),
    ('replace-water-heater', 1, 'Water heater + connectors', '$600-$1800', 'Plumbing supply', null),
    ('mini-split-install-plan', 1, 'Mini-split system', '$1200-$3000', 'HVAC supplier', null),
    ('garage-epoxy-floor', 1, '2-part epoxy floor kit', '$150-$500', 'Home center', null),
    ('full-roof-shingle-section-repair', 1, 'Architectural shingles + underlayment', '$500-$1800', 'Roofing supply', null),
    ('track-high-water-bill', 1, 'Toilet dye tablets', '$5-$12', 'Hardware store', null),
    ('diagnose-flickering-lights', 1, 'Clamp meter', '$25-$60', 'Hardware store', null),
    ('trace-musty-odor-bathroom', 1, 'Moisture meter', '$25-$50', 'Hardware store', null),
    ('inspect-foundation-cracks', 1, 'Crack gauge card', '$5-$15', 'Online', null),
    ('electrical-bonding-upgrade', 1, 'Service bonding components', 'Pro-supplied', 'Licensed electrician', null),
    ('roof-replacement-consult', 1, 'Roof system quote packet', 'Included in bids', 'Roofing contractor', null)
) as m(slug, ord, name, price_text, retailer, url)
  on qt.slug = m.slug;

insert into public.quest_template_steps (template_id, "order", text)
select qt.id, s.ord, s.text
from public.quest_templates qt
join (
  values
    ('replace-hvac-filter', 1, 'Turn off thermostat and open return grille.'),
    ('replace-hvac-filter', 2, 'Replace filter with airflow arrow toward blower.'),
    ('clean-dryer-vent', 1, 'Unplug dryer and pull away from wall.'),
    ('clean-dryer-vent', 2, 'Brush lint from vent duct and exterior flap.'),
    ('test-gfci-outlets', 1, 'Press TEST and verify outlet power drops.'),
    ('test-gfci-outlets', 2, 'Press RESET and confirm restored power.'),
    ('flush-water-heater', 1, 'Connect hose to drain valve and route safely.'),
    ('flush-water-heater', 2, 'Drain several gallons until water clears.'),
    ('pool-skimmer-basket', 1, 'Shut off pump and remove skimmer lid.'),
    ('pool-skimmer-basket', 2, 'Empty basket, rinse, and reinstall.'),
    ('tighten-loose-doorknobs', 1, 'Check all knobs and handles for play.'),
    ('tighten-loose-doorknobs', 2, 'Tighten mounting screws and re-test.'),
    ('clean-gutters-spot-check', 1, 'Scoop debris from low-flow gutter sections.'),
    ('clean-gutters-spot-check', 2, 'Run hose to verify downspout flow.'),
    ('check-smoke-co-detectors', 1, 'Press TEST on each alarm in the house.'),
    ('check-smoke-co-detectors', 2, 'Replace weak batteries and log replacement date.'),
    ('reseal-bathtub-caulk', 1, 'Remove old caulk and clean joint surfaces.'),
    ('reseal-bathtub-caulk', 2, 'Apply fresh silicone bead and tool smooth.'),
    ('power-wash-siding', 1, 'Pre-wet and apply siding-safe detergent.'),
    ('power-wash-siding', 2, 'Rinse top to bottom with controlled pressure.'),
    ('mulch-foundation-beds', 1, 'Edge beds and remove weeds/debris.'),
    ('mulch-foundation-beds', 2, 'Apply 2-3 inch mulch layer away from siding.'),
    ('garage-organization-reset', 1, 'Sort items into keep/donate/discard zones.'),
    ('garage-organization-reset', 2, 'Install hooks/bins and label categories.'),
    ('replace-toilet-flapper', 1, 'Shut off valve and drain tank.'),
    ('replace-toilet-flapper', 2, 'Install new flapper and adjust chain slack.'),
    ('install-smart-thermostat', 1, 'Shut off HVAC breaker and label wires.'),
    ('install-smart-thermostat', 2, 'Mount base, connect wires, and run setup.'),
    ('touch-up-interior-paint', 1, 'Patch holes and sand smooth once dry.'),
    ('touch-up-interior-paint', 2, 'Prime if needed and paint feathered edge.'),
    ('regrout-shower-tiles', 1, 'Remove loose grout from target joints.'),
    ('regrout-shower-tiles', 2, 'Pack new grout and wipe haze after set.'),
    ('pool-filter-deep-clean', 1, 'Depressurize and open filter housing.'),
    ('pool-filter-deep-clean', 2, 'Clean media/cartridge and reassemble.'),
    ('attic-air-sealing', 1, 'Locate attic penetrations and top plate gaps.'),
    ('attic-air-sealing', 2, 'Seal gaps with foam/caulk per fire code.'),
    ('replace-deck-boards', 1, 'Remove damaged boards and inspect joists.'),
    ('replace-deck-boards', 2, 'Install new boards with proper spacing.'),
    ('install-french-drain', 1, 'Mark trench path and verify utility clearances.'),
    ('install-french-drain', 2, 'Lay pipe in gravel trench and backfill.'),
    ('replace-water-heater', 1, 'Disconnect old heater and remove safely.'),
    ('replace-water-heater', 2, 'Install new unit and verify no leaks.'),
    ('mini-split-install-plan', 1, 'Mount indoor head and outdoor condenser.'),
    ('mini-split-install-plan', 2, 'Evacuate lines and commission per manual.'),
    ('garage-epoxy-floor', 1, 'Degrease/etch slab and repair pitting.'),
    ('garage-epoxy-floor', 2, 'Apply base coat, flakes, and top coat.'),
    ('full-roof-shingle-section-repair', 1, 'Tear off damaged section to deck.'),
    ('full-roof-shingle-section-repair', 2, 'Install underlayment and reshingle to pattern.'),
    ('track-high-water-bill', 1, 'Perform meter leak test with all fixtures off.'),
    ('track-high-water-bill', 2, 'Isolate fixtures to pinpoint source usage.'),
    ('diagnose-flickering-lights', 1, 'Identify if issue is fixture, bulb, or circuit-wide.'),
    ('diagnose-flickering-lights', 2, 'Document load conditions when flicker occurs.'),
    ('trace-musty-odor-bathroom', 1, 'Inspect fan ducting, grout lines, and caulk joints.'),
    ('trace-musty-odor-bathroom', 2, 'Measure moisture and note recurring wet zones.'),
    ('inspect-foundation-cracks', 1, 'Map crack locations and measure widths.'),
    ('inspect-foundation-cracks', 2, 'Monitor changes and capture dated photos.'),
    ('electrical-bonding-upgrade', 1, 'Collect panel photos and current bonding notes.'),
    ('electrical-bonding-upgrade', 2, 'Request licensed quotes and permit scope.'),
    ('roof-replacement-consult', 1, 'Get 3 written roof replacement bids.'),
    ('roof-replacement-consult', 2, 'Compare warranty, ventilation, and underlayment specs.')
) as s(slug, ord, text)
  on qt.slug = s.slug;
