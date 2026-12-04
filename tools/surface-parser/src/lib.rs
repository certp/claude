//! A UTF-16 parser for the deliberately limited, curated surface HTML grammar.
//! It preserves JavaScript string offsets, including unpaired surrogate code units.
use std::cell::RefCell;

const BOLD: u16 = 1;
const ITALIC: u16 = 2;
const CODE: u16 = 4;
const PRE: u16 = 8;
const DECORATION: u16 = 16;

fn eq_ascii(units: &[u16], ascii: &str) -> bool {
    units.len() == ascii.len()
        && units
            .iter()
            .zip(ascii.bytes())
            .all(|(&u, b)| u8::try_from(u).is_ok_and(|c| c.eq_ignore_ascii_case(&b)))
}

fn one_of(units: &[u16], names: &[&str]) -> bool {
    names.iter().any(|name| eq_ascii(units, name))
}

fn starts(units: &[u16], ascii: &str) -> bool {
    units.len() >= ascii.len()
        && units[..ascii.len()]
            .iter()
            .copied()
            .eq(ascii.bytes().map(u16::from))
}

fn find(units: &[u16], ascii: &str) -> Option<usize> {
    units.windows(ascii.len()).position(|w| starts(w, ascii))
}

fn letter(u: u16) -> bool {
    u8::try_from(u).is_ok_and(|c| c.is_ascii_alphabetic())
}

fn digit(u: u16) -> bool {
    (48..=57).contains(&u)
}

// ECMAScript WhiteSpace and LineTerminator, not Rust's Unicode White_Space.
fn whitespace(u: u16) -> bool {
    matches!(u, 9..=13 | 32 | 0xa0 | 0x1680 | 0x2000..=0x200a | 0x2028 | 0x2029 | 0x202f | 0x205f | 0x3000 | 0xfeff)
}

fn entity(key: &[u16]) -> Option<char> {
    if key.first() == Some(&35) {
        let hex = matches!(key.get(1), Some(88 | 120));
        let digits = &key[if hex { 2 } else { 1 }..];
        let radix = if hex { 16 } else { 10 };
        if digits.is_empty() {
            return None;
        }
        let mut number = 0u32;
        for &unit in digits {
            let d = char::from_u32(u32::from(unit))?.to_digit(radix)?;
            number = number.saturating_mul(radix).saturating_add(d);
        }
        return Some(
            char::from_u32(number)
                .filter(|&c| c != '\0')
                .unwrap_or('\u{fffd}'),
        );
    }
    const NAMED: [(&str, char); 21] = [
        ("amp", '&'),
        ("lt", '<'),
        ("gt", '>'),
        ("quot", '"'),
        ("apos", '\''),
        ("nbsp", ' '),
        ("ndash", '–'),
        ("mdash", '—'),
        ("hellip", '…'),
        ("lsquo", '‘'),
        ("rsquo", '’'),
        ("ldquo", '“'),
        ("rdquo", '”'),
        ("bull", '•'),
        ("times", '×'),
        ("le", '≤'),
        ("ge", '≥'),
        ("rarr", '→'),
        ("larr", '←'),
        ("copy", '©'),
        ("reg", '®'),
    ];
    NAMED.iter().find_map(|(name, value)| {
        (key.len() == name.len() && key.iter().copied().eq(name.bytes().map(u16::from)))
            .then_some(*value)
    })
}

fn flags(stack: &[&[u16]]) -> u16 {
    let mut flags = 0;
    for tag in stack {
        if one_of(
            tag,
            &["strong", "b", "th", "h1", "h2", "h3", "h4", "h5", "h6"],
        ) {
            flags |= BOLD;
        }
        if one_of(tag, &["em", "i"]) {
            flags |= ITALIC;
        }
        if one_of(tag, &["code", "pre"]) {
            flags |= CODE;
        }
        if eq_ascii(tag, "pre") {
            flags |= PRE;
        }
    }
    flags
}

fn finish(output: &mut Vec<u16>, start: usize) {
    let length = output.len() - start - 3;
    if length == 0 {
        output.truncate(start);
    } else {
        output[start + 1] = length as u16;
        output[start + 2] = (length >> 16) as u16;
    }
}

fn literal(output: &mut Vec<u16>, style: u16, value: &str) {
    let start = output.len();
    output.extend([style, 0, 0]);
    output.extend(value.encode_utf16());
    finish(output, start);
}

fn newline(output: &mut Vec<u16>, style: u16) {
    if output.last().is_some_and(|&u| u != 10) {
        literal(output, style, "\n");
    }
}

fn text(output: &mut Vec<u16>, style: u16, token: &[u16]) {
    let start = output.len();
    output.extend([style, 0, 0]);
    let mut space = false;
    let mut cursor = 0;
    while cursor < token.len() {
        let mut decoded = [token[cursor], 0];
        let mut count = 1;
        let mut consumed = 1;
        if token[cursor] == 38 {
            // A candidate cannot contain another '&' or any character outside
            // the original entity grammar. Scan once, without rescanning suffixes.
            let rest = &token[cursor + 1..];
            let end = rest
                .iter()
                .position(|&u| !(letter(u) || digit(u) || u == 35));
            if let Some(end) = end
                && rest[end] == 59
                && let Some(value) = entity(&rest[..end])
            {
                count = value.encode_utf16(&mut decoded).len();
                consumed = end + 2;
            }
        }
        for &unit in &decoded[..count] {
            if style & PRE == 0 && whitespace(unit) {
                if !space {
                    output.push(32);
                }
                space = true;
            } else {
                output.push(unit);
                space = false;
            }
        }
        cursor += consumed;
    }
    finish(output, start);
}

fn parse(input: &[u16], output: &mut Vec<u16>) {
    let mut stack: Vec<(&[u16], u16)> = Vec::new();
    let mut style = 0;
    let mut lists: Vec<(bool, u32)> = Vec::new();
    let mut cursor = 0;
    while cursor < input.len() {
        let rest = &input[cursor..];
        if starts(rest, "<!--")
            && let Some(end) = find(&rest[4..], "-->")
        {
            cursor += 4 + end + 3;
            continue;
        }
        if rest[0] != 60 {
            let end = rest.iter().position(|&u| u == 60).unwrap_or(rest.len());
            text(output, style, &rest[..end]);
            cursor += end;
            continue;
        }
        let closing = rest.get(1) == Some(&47);
        let begin = if closing { 2 } else { 1 };
        if !rest.get(begin).is_some_and(|&u| letter(u)) {
            text(output, style, &rest[..1]);
            cursor += 1;
            continue;
        }
        let Some(end) = rest.iter().position(|&u| u == 62) else {
            text(output, style, &rest[..1]);
            cursor += 1;
            continue;
        };
        let token = &rest[..=end];
        cursor += token.len();
        let length = token[begin..]
            .iter()
            .take_while(|&&u| letter(u) || digit(u))
            .count();
        let tag = &token[begin..begin + length];
        if token.get(begin + length) == Some(&95) {
            text(output, style, token);
            continue;
        }
        let block = one_of(
            tag,
            &[
                "p",
                "div",
                "section",
                "blockquote",
                "pre",
                "ul",
                "ol",
                "li",
                "tr",
                "table",
                "h1",
                "h2",
                "h3",
                "h4",
                "h5",
                "h6",
            ],
        );
        if eq_ascii(tag, "br") {
            literal(output, style, "\n");
            continue;
        }
        if block {
            newline(output, style);
        }
        if closing {
            if one_of(tag, &["td", "th"]) {
                literal(output, style | DECORATION, "   |   ");
            }
            if one_of(tag, &["ul", "ol"]) {
                lists.pop();
            }
            if let Some(index) = stack.iter().rposition(|(open, _)| {
                open.len() == tag.len()
                    && open
                        .iter()
                        .zip(tag)
                        .all(|(&a, &b)| (a as u8).eq_ignore_ascii_case(&(b as u8)))
            }) {
                style = stack[index].1;
                stack.truncate(index);
            }
            continue;
        }
        if one_of(tag, &["ul", "ol"]) {
            lists.push((eq_ascii(tag, "ol"), 0));
        }
        if eq_ascii(tag, "li") {
            if let Some((true, index)) = lists.last_mut() {
                *index += 1;
                literal(output, style | DECORATION, &format!("{index}. "));
            } else {
                literal(output, style | DECORATION, "• ");
            }
        }
        if !one_of(tag, &["hr", "img", "input", "wbr", "meta", "link"])
            && !token.ends_with(&[47, 62])
        {
            stack.push((tag, style));
            style |= flags(&[tag]);
        }
        if eq_ascii(tag, "hr") {
            newline(output, style);
        }
    }
}

thread_local! {
    static INPUT: RefCell<Vec<u16>> = const { RefCell::new(Vec::new()) };
    static OUTPUT: RefCell<Vec<u16>> = const { RefCell::new(Vec::new()) };
}

// The host writes UTF-16 into an owned buffer and reads the packed result.
// No Rust raw pointer dereferences or unchecked slices are needed.
#[unsafe(no_mangle)]
pub extern "C" fn input(length: usize) -> usize {
    clear();
    INPUT.with_borrow_mut(|input| {
        input.resize(length, 0);
        input.as_mut_ptr() as usize
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn run() -> usize {
    INPUT.with_borrow(|input| {
        OUTPUT.with_borrow_mut(|output| {
            output.reserve(input.len().saturating_mul(4).saturating_add(32));
            parse(input, output);
            output.as_ptr() as usize
        })
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn output_length() -> usize {
    OUTPUT.with_borrow(Vec::len)
}

#[unsafe(no_mangle)]
pub extern "C" fn clear() {
    INPUT.with_borrow_mut(|input| {
        input.fill(0);
        std::hint::black_box(input.as_slice());
        input.clear();
    });
    OUTPUT.with_borrow_mut(|output| {
        output.fill(0);
        std::hint::black_box(output.as_slice());
        output.clear();
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn preserves_style_and_offsets() {
        let mut result = Vec::new();
        parse(
            &"<b>Việt &amp; 😀</b>".encode_utf16().collect::<Vec<_>>(),
            &mut result,
        );
        let expected = "Việt & 😀".encode_utf16().collect::<Vec<_>>();
        assert_eq!(&result[..3], &[BOLD, expected.len() as u16, 0]);
        assert_eq!(&result[3..], expected);
    }

    #[test]
    fn invalid_code_points_and_ecmascript_spaces() {
        assert_eq!(
            entity(&"#0".encode_utf16().collect::<Vec<_>>()),
            Some('\u{fffd}')
        );
        assert_eq!(
            entity(&"#xD800".encode_utf16().collect::<Vec<_>>()),
            Some('\u{fffd}')
        );
        assert_eq!(entity(&"AMP".encode_utf16().collect::<Vec<_>>()), None);
        assert!(whitespace(0xfeff));
        assert!(!whitespace(0x85));
    }
}
