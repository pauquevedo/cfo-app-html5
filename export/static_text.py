"""Sentences of the page that point at a chart, a colour or a control are reworded for the static export, which has
tables only. The checker applies the same rewording to what it reads from the page, so the two can still be compared."""
import re

REWRITES = [
    (r'One cell for each light at each of the last (\d+) weekly closes( \(\d+ are on file\))?, oldest on the left\. Hatched cells were rebuilt (.*?); plain ones were read at their own close and locked\.',
     r'The table “The lights week by week” below has one row for each of the last \1 weekly closes\2. Rows marked “Rebuilt” were rebuilt \3; the others were read at their own close and locked.'),
    (r'Read on weekly closes; the Period menu does not apply here', 'Read on weekly closes; they do not change with the period'),
    (r'This chart does not change with the period\.', 'This table does not change with the period.'),
    (r'; the grey line is all \d+ stocks\. The four panels share one scale\.', '.'),
    (r' ?Deeper blue means more stocks above their average; deeper ruby means more stocks near their low\.', ''),
    (r'Above the line near-term fear exceeds longer-term fear\.', 'Above 1.00 near-term fear exceeds longer-term fear.'),
    (r'the chart starts a month earlier\. A falling line means', 'the table starts a month earlier. A falling figure means'),
    (r' ?Solid lines are policy rates, dashed lines inflation\.', ''),
    (r' ?Select a (layer or a region|company) to open its deep dive\.', ''),
    (r'(<p[^>]*>)?(<b>)?Tabs, period and toggles\.(</b>)?.*?(</p>|$)', ''),
    (r'The quotes under the charts are written by a rule from the numbers on screen, so they change with the period\.', 'The quoted sentences are written by a rule from the numbers; here they are for the quarter to date.'),
    (r' The chart shows the last ten sessions; changes are measured from the close before the last one\.', ''),
    (r'(from this morning’s figures), \d+ (?:min|h) ago\.', r'\1.'),
]


def to_static(text: str) -> str:
    for pat, rep in REWRITES:
        text = re.sub(pat, rep, text)
    return text
