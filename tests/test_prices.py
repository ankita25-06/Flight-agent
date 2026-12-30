import db
from flight_tools_duffel import get_price_insight


def add_history(prices, cabin="economy"):
    for price in prices:
        db.save_price("DEL-LON", price, "USD", cabin, 1)


def verdict(price, cheapest):
    return get_price_insight("del", "lon", price, cheapest, "USD")["verdict"]


def test_pricier_offer_is_compared_with_this_search():
    add_history(range(100, 120))
    assert verdict(150, 100) == "50.0% above today's cheapest option"


def test_cheapest_offer_is_low_or_high_against_history():
    add_history(range(100, 120))
    assert verdict(100, 100).startswith("LOW")
    assert verdict(119, 119) == "HIGH"


def test_unchanging_price_is_typical():
    add_history([100] * 20)
    assert verdict(100, 100) == "TYPICAL"


def test_other_cabins_do_not_count():
    add_history(range(100, 120), cabin="business")
    assert verdict(100, 100) == "CHEAPEST of today's options"


def test_nineteen_searches_are_not_enough():
    add_history(range(100, 119))
    assert verdict(100, 100) == "CHEAPEST of today's options"
