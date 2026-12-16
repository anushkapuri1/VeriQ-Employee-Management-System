import gzip
import json
import os
import re
import time
import urllib.request
from functools import lru_cache


DATA_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'data'))

COUNTRY_NAME_TO_ISO = {
    'india': 'IN',
    'united states': 'US',
    'usa': 'US',
    'united kingdom': 'GB',
    'uk': 'GB',
    'canada': 'CA',
    'australia': 'AU',
    'germany': 'DE',
    'france': 'FR',
    'japan': 'JP',
    'singapore': 'SG',
    'united arab emirates': 'AE',
    'uae': 'AE',
    'netherlands': 'NL',
    'switzerland': 'CH',
    'brazil': 'BR',
    'china': 'CN',
    'ireland': 'IE',
    'spain': 'ES',
    'italy': 'IT',
    'south africa': 'ZA',
    'mexico': 'MX',
    'sweden': 'SE',
    'new zealand': 'NZ',
    'philippines': 'PH',
    'indonesia': 'ID',
    'malaysia': 'MY',
    'saudi arabia': 'SA',
    'nigeria': 'NG',
    'argentina': 'AR',
    'austria': 'AT',
    'belgium': 'BE',
    'chile': 'CL',
    'colombia': 'CO',
    'denmark': 'DK',
    'egypt': 'EG',
    'finland': 'FI',
    'greece': 'GR',
    'hong kong': 'HK',
    'israel': 'IL',
    'kenya': 'KE',
    'norway': 'NO',
    'poland': 'PL',
    'portugal': 'PT',
    'qatar': 'QA',
    'south korea': 'KR',
    'taiwan': 'TW',
    'thailand': 'TH',
    'turkey': 'TR',
    'vietnam': 'VN',
}

INDIAN_STATES_AND_UTS = [
    # 28 States
    ('Andhra Pradesh', 'State'),
    ('Arunachal Pradesh', 'State'),
    ('Assam', 'State'),
    ('Bihar', 'State'),
    ('Chhattisgarh', 'State'),
    ('Goa', 'State'),
    ('Gujarat', 'State'),
    ('Haryana', 'State'),
    ('Himachal Pradesh', 'State'),
    ('Jharkhand', 'State'),
    ('Karnataka', 'State'),
    ('Kerala', 'State'),
    ('Madhya Pradesh', 'State'),
    ('Maharashtra', 'State'),
    ('Manipur', 'State'),
    ('Meghalaya', 'State'),
    ('Mizoram', 'State'),
    ('Nagaland', 'State'),
    ('Odisha', 'State'),
    ('Punjab', 'State'),
    ('Rajasthan', 'State'),
    ('Sikkim', 'State'),
    ('Tamil Nadu', 'State'),
    ('Telangana', 'State'),
    ('Tripura', 'State'),
    ('Uttar Pradesh', 'State'),
    ('Uttarakhand', 'State'),
    ('West Bengal', 'State'),
    # 8 Union Territories
    ('Andaman and Nicobar Islands', 'Union Territory'),
    ('Chandigarh', 'Union Territory'),
    ('Dadra and Nagar Haveli and Daman and Diu', 'Union Territory'),
    ('Delhi', 'Union Territory'),
    ('Jammu and Kashmir', 'Union Territory'),
    ('Ladakh', 'Union Territory'),
    ('Lakshadweep', 'Union Territory'),
    ('Puducherry', 'Union Territory'),
]

STATE_ALIAS_MAP = {
    'andaman & nicobar islands': 'Andaman and Nicobar Islands',
    'jammu & kashmir': 'Jammu and Kashmir',
    'pondicherry': 'Puducherry',
    'orissa': 'Odisha',
    'uttaranchal': 'Uttarakhand',
    'nct of delhi': 'Delhi',
    'new delhi': 'Delhi',
    'dadra & nagar haveli': 'Dadra and Nagar Haveli and Daman and Diu',
    'daman & diu': 'Dadra and Nagar Haveli and Daman and Diu',
    'dadra and nagar haveli': 'Dadra and Nagar Haveli and Daman and Diu',
    'daman and diu': 'Dadra and Nagar Haveli and Daman and Diu',
}

_EXTERNAL_PIN_CACHE = {}  # pin -> (timestamp, payload_or_none)
_PIN_CACHE_TTL_SECONDS = 3600


def _norm(val: str) -> str:
    return re.sub(r'\s+', ' ', (val or '').strip().lower().replace('&', 'and'))


@lru_cache(maxsize=1)
def _load_india_data() -> dict:
    path = os.path.join(DATA_DIR, 'india_locations.json.gz')
    if not os.path.exists(path):
        return {'states': {}, 'pincodes': {}}
    with gzip.open(path, 'rt', encoding='utf-8') as f:
        return json.load(f)


@lru_cache(maxsize=1)
def _load_world_data() -> dict:
    path = os.path.join(DATA_DIR, 'world_locations.json.gz')
    if not os.path.exists(path):
        return {}
    with gzip.open(path, 'rt', encoding='utf-8') as f:
        return json.load(f)


class LocationService:
    """Authoritative Country -> State -> District -> City -> Postal PIN validation service."""

    @staticmethod
    def normalize_country_iso(country: str) -> str:
        c = (country or 'India').strip()
        if len(c) == 2 and c.isalpha():
            return c.upper()
        return COUNTRY_NAME_TO_ISO.get(c.lower(), 'IN' if c.lower() == 'india' else c.upper()[:2])

    @classmethod
    def normalize_indian_state(cls, state_name: str) -> str:
        raw = re.sub(r'\s+', ' ', (state_name or '').strip())
        if not raw:
            return ''
        lower = raw.lower()
        if lower in STATE_ALIAS_MAP:
            return STATE_ALIAS_MAP[lower]
        for canonical, _ in INDIAN_STATES_AND_UTS:
            if canonical.lower() == lower or _norm(canonical) == _norm(raw):
                return canonical
        return raw

    @classmethod
    def get_states(cls, country: str = 'India') -> dict:
        iso = cls.normalize_country_iso(country)
        if iso == 'IN':
            states = [
                {'name': name, 'type': stype}
                for name, stype in INDIAN_STATES_AND_UTS
            ]
            return {
                'country': country or 'India',
                'country_iso': 'IN',
                'has_states': True,
                'states': states,
                'total': len(states),
            }

        world = _load_world_data()
        country_data = world.get(iso, {})
        states = [
            {'name': st_name, 'type': 'State / Region'}
            for st_name in sorted(country_data.keys())
        ]
        return {
            'country': country,
            'country_iso': iso,
            'has_states': len(states) > 0,
            'states': states,
            'total': len(states),
        }

    @classmethod
    def get_districts(cls, country: str, state: str) -> dict:
        iso = cls.normalize_country_iso(country)
        clean_state = (state or '').strip()
        if not clean_state:
            return {'country_iso': iso, 'state': '', 'has_districts': False, 'districts': []}

        if iso == 'IN':
            canonical_state = cls.normalize_indian_state(clean_state)
            india = _load_india_data()
            state_obj = india.get('states', {}).get(canonical_state)
            if not state_obj:
                return {'country_iso': 'IN', 'state': canonical_state, 'has_districts': False, 'districts': [], 'valid_state': False}
            districts = sorted(state_obj.get('districts', {}).keys())
            return {
                'country_iso': 'IN',
                'state': canonical_state,
                'state_type': state_obj.get('type', 'State'),
                'has_districts': len(districts) > 0,
                'districts': districts,
                'valid_state': True,
            }

        world = _load_world_data()
        country_data = world.get(iso, {})
        matched_state = next((k for k in country_data.keys() if _norm(k) == _norm(clean_state)), None)
        if not matched_state:
            return {'country_iso': iso, 'state': clean_state, 'has_districts': False, 'districts': [], 'valid_state': False}
        districts = sorted(country_data[matched_state].get('districts', {}).keys())
        return {
            'country_iso': iso,
            'state': matched_state,
            'has_districts': len(districts) > 0,
            'districts': districts,
            'valid_state': True,
        }

    @classmethod
    def get_cities(cls, country: str, state: str, district: str = '') -> dict:
        iso = cls.normalize_country_iso(country)
        clean_state = (state or '').strip()
        clean_dist = (district or '').strip()
        if not clean_state:
            return {'country_iso': iso, 'state': '', 'district': '', 'cities': []}

        if iso == 'IN':
            canonical_state = cls.normalize_indian_state(clean_state)
            india = _load_india_data()
            state_obj = india.get('states', {}).get(canonical_state)
            if not state_obj or not clean_dist:
                return {'country_iso': 'IN', 'state': canonical_state, 'district': clean_dist, 'cities': [], 'valid_district': False}
            districts_map = state_obj.get('districts', {})
            matched_dist = next((d for d in districts_map.keys() if _norm(d) == _norm(clean_dist)), None)
            if not matched_dist:
                return {'country_iso': 'IN', 'state': canonical_state, 'district': clean_dist, 'cities': [], 'valid_district': False}
            cities = sorted(districts_map[matched_dist])
            return {
                'country_iso': 'IN',
                'state': canonical_state,
                'district': matched_dist,
                'cities': cities,
                'valid_district': True,
            }

        world = _load_world_data()
        country_data = world.get(iso, {})
        matched_state = next((k for k in country_data.keys() if _norm(k) == _norm(clean_state)), None)
        if not matched_state:
            return {'country_iso': iso, 'state': clean_state, 'district': clean_dist, 'cities': [], 'valid_district': False}

        st_entry = country_data[matched_state]
        d_map = st_entry.get('districts', {})
        if clean_dist and d_map:
            matched_dist = next((d for d in d_map.keys() if _norm(d) == _norm(clean_dist)), None)
            if matched_dist:
                dist_cities = d_map.get(matched_dist, [])
                return {
                    'country_iso': iso,
                    'state': matched_state,
                    'district': matched_dist,
                    'cities': dist_cities if dist_cities else st_entry.get('cities', []),
                    'valid_district': True,
                }
            return {'country_iso': iso, 'state': matched_state, 'district': clean_dist, 'cities': [], 'valid_district': False}

        return {
            'country_iso': iso,
            'state': matched_state,
            'district': clean_dist,
            'cities': st_entry.get('cities', []),
            'valid_district': True,
        }

    @classmethod
    def _lookup_external_india_pin(cls, pincode: str):
        now = time.time()
        cached = _EXTERNAL_PIN_CACHE.get(pincode)
        if cached and (now - cached[0]) < _PIN_CACHE_TTL_SECONDS:
            return cached[1]

        try:
            req = urllib.request.Request(
                f'https://api.postalpincode.in/pincode/{pincode}',
                headers={'User-Agent': 'VeriQ-EMS/2.0'}
            )
            with urllib.request.urlopen(req, timeout=2.5) as resp:
                raw = json.loads(resp.read().decode('utf-8'))
                if isinstance(raw, list) and raw and raw[0].get('Status') == 'Success':
                    offices = raw[0].get('PostOffice') or []
                    if offices:
                        first = offices[0]
                        result = {
                            'state': cls.normalize_indian_state(first.get('State') or first.get('Circle') or ''),
                            'district': (first.get('District') or '').strip(),
                            'post_offices': [o.get('Name') for o in offices if o.get('Name')][:15],
                            'blocks': sorted({o.get('Block') for o in offices if o.get('Block') and o.get('Block') != 'NA'}),
                        }
                        _EXTERNAL_PIN_CACHE[pincode] = (now, result)
                        return result
        except Exception:
            pass

        _EXTERNAL_PIN_CACHE[pincode] = (now - (_PIN_CACHE_TTL_SECONDS - 120), None)
        return None

    @classmethod
    def validate_pincode(
        cls,
        country: str,
        state: str = '',
        district: str = '',
        city: str = '',
        pincode: str = '',
        allow_external: bool = True,
    ) -> dict:
        iso = cls.normalize_country_iso(country)
        pin = (pincode or '').strip()

        if not pin:
            return {
                'valid': False,
                'verified': False,
                'verification_status': 'invalid_format',
                'message': 'PIN / Postal code is required.',
            }

        if iso != 'IN':
            if not re.match(r'^[A-Za-z0-9][A-Za-z0-9\-\s]{1,10}[A-Za-z0-9]$', pin):
                return {
                    'valid': False,
                    'verified': False,
                    'verification_status': 'invalid_format',
                    'message': 'Please enter a valid postal code (3–12 alphanumeric characters).',
                }
            return {
                'valid': True,
                'verified': False,
                'verification_status': 'format_only',
                'pincode': pin,
                'message': 'Postal code format is valid; automated postal cross-verification is enabled for India.',
            }

        # Strict Indian 6-digit PIN format check
        if not re.match(r'^[1-9][0-9]{5}$', pin):
            return {
                'valid': False,
                'verified': False,
                'verification_status': 'invalid_format',
                'pincode': pin,
                'message': 'Indian PIN code must be exactly 6 numeric digits (cannot start with 0).',
            }

        india = _load_india_data()
        local_record = india.get('pincodes', {}).get(pin)
        ext_record = None
        if allow_external and not local_record:
            ext_record = cls._lookup_external_india_pin(pin)

        record = None
        source = None
        if local_record:
            record = {
                'state': cls.normalize_indian_state(local_record.get('s', '')),
                'district': local_record.get('d', ''),
                'places': local_record.get('p', []),
            }
            source = 'india_postal_dataset'
        elif ext_record:
            record = {
                'state': cls.normalize_indian_state(ext_record.get('state', '')),
                'district': ext_record.get('district', ''),
                'places': ext_record.get('blocks', []) + ext_record.get('post_offices', []),
            }
            source = 'india_post_api'

        if not record:
            return {
                'valid': True,
                'verified': False,
                'verification_status': 'format_only',
                'pincode': pin,
                'source': 'format_check',
                'message': f'PIN code {pin} matches 6-digit Indian format, but was not found in the postal registry to cross-verify against the selected location.',
            }

        selected_state = cls.normalize_indian_state(state)
        rec_state = cls.normalize_indian_state(record['state'])
        if selected_state and _norm(selected_state) != _norm(rec_state):
            return {
                'valid': False,
                'verified': False,
                'verification_status': 'mismatch',
                'pincode': pin,
                'source': source,
                'matched_state': rec_state,
                'matched_district': record['district'],
                'post_offices': record['places'][:8],
                'message': f"PIN code {pin} belongs to {rec_state} ({record['district']}), not {selected_state}.",
            }

        selected_district = (district or '').strip()
        rec_district = (record['district'] or '').strip()
        if selected_district and rec_district and _norm(selected_district) != _norm(rec_district):
            # Double check live India Post API in case an updated district boundary differs from static dump
            live = cls._lookup_external_india_pin(pin) if (allow_external and source == 'india_postal_dataset') else ext_record
            if live and _norm(live.get('district', '')) == _norm(selected_district):
                record['district'] = live['district']
                record['places'] = live.get('blocks', []) + live.get('post_offices', [])
                source = 'india_post_api'
            else:
                return {
                    'valid': False,
                    'verified': False,
                    'verification_status': 'mismatch',
                    'pincode': pin,
                    'source': source,
                    'matched_state': rec_state,
                    'matched_district': rec_district,
                    'post_offices': record['places'][:8],
                    'message': f"PIN code {pin} belongs to {rec_district} district ({rec_state}), not {selected_district}.",
                }

        return {
            'valid': True,
            'verified': True,
            'verification_status': 'verified',
            'pincode': pin,
            'source': source,
            'matched_state': rec_state,
            'matched_district': record['district'],
            'post_offices': record['places'][:10],
            'message': f"Verified Indian PIN {pin} — {record['district']}, {rec_state}.",
        }

    @classmethod
    def validate_location_hierarchy(
        cls,
        *,
        country: str,
        state: str,
        district: str,
        city: str,
        pincode: str,
        allow_external_pin_lookup: bool = True,
    ):
        """
        Validates Country -> State -> District -> City -> PIN consistency for company registration.
        Returns (is_valid: bool, normalized_dict_or_error: dict).
        """
        clean_country = (country or 'India').strip()
        iso = cls.normalize_country_iso(clean_country)
        clean_state = (state or '').strip()
        clean_district = (district or '').strip()
        clean_city = (city or '').strip()
        clean_pin = (pincode or '').strip()

        states_res = cls.get_states(clean_country)
        if states_res['has_states']:
            if not clean_state:
                return False, {'error': 'State / Union Territory is required.'}
            if iso == 'IN':
                canonical_st = cls.normalize_indian_state(clean_state)
                valid_names = {s['name'].lower(): s['name'] for s in states_res['states']}
                if canonical_st.lower() not in valid_names:
                    return False, {'error': f"'{clean_state}' is not a valid Indian State or Union Territory."}
                clean_state = valid_names[canonical_st.lower()]
            else:
                matched_st = next((s['name'] for s in states_res['states'] if _norm(s['name']) == _norm(clean_state)), None)
                if not matched_st:
                    return False, {'error': f"'{clean_state}' is not a valid state/region for {clean_country}."}
                clean_state = matched_st

        dist_res = cls.get_districts(clean_country, clean_state)
        if dist_res['has_districts']:
            if not clean_district:
                return False, {'error': f"District is required for {clean_state}."}
            matched_dist = next((d for d in dist_res['districts'] if _norm(d) == _norm(clean_district)), None)
            if not matched_dist:
                return False, {'error': f"District '{clean_district}' does not belong to {clean_state}."}
            clean_district = matched_dist
        elif iso == 'IN' and not clean_district:
            return False, {'error': 'District is required.'}

        if not clean_city or len(clean_city) < 2:
            return False, {'error': 'City / Town is required.'}

        pin_res = cls.validate_pincode(
            country=clean_country,
            state=clean_state,
            district=clean_district,
            city=clean_city,
            pincode=clean_pin,
            allow_external=allow_external_pin_lookup,
        )
        if not pin_res['valid']:
            return False, {'error': pin_res['message']}

        return True, {
            'country': clean_country,
            'country_iso': iso,
            'state': clean_state,
            'district': clean_district,
            'city': clean_city,
            'pincode': pin_res.get('pincode', clean_pin),
            'pin_verification': pin_res,
        }
