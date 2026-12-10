import re

def normalize_email(email: str) -> str:
    """Trims whitespace and lowercases email address."""
    if not email:
        return ""
    return email.strip().lower()

def sanitize_csv_cell(val) -> str:
    """
    Prevents CSV / Spreadsheet Formula Injection (CWE-1236).
    If a cell value starts with '=', '+', '-', '@', tab, or carriage return,
    it is prepended with a single quote (') so that spreadsheet programs
    treat it as raw text rather than executable formula.
    """
    if val is None:
        return ""
    s_val = str(val)
    if s_val and s_val[0] in ('=', '+', '-', '@', '\t', '\r'):
        return f"'{s_val}"
    return s_val
