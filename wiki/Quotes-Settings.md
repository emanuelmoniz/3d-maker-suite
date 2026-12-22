# Quotes settings

The numbers behind every price: the pricing defaults of a quote, and whether printers and accessories count in costs. Your currency and the energy price are in [Settings](Settings-General.md).

![The Quotes settings](../docs/images/wiki-quotes-settings.png)

Open it with the gear button at the top right of [Quotes](Quotes.md). The back arrow returns to **Quotes**. With [Accounting](Settings-General.md#accounting) off, open it with **Cost settings: wear and pricing** under the switch in **Settings**. The page is called **Quotes settings** and has three cards, **Costs**, **Printers** and **Accessories**. It has no tabs and no **Sources**, because quotes are made here, not imported.

## Who can use it

| You can | You need |
|---|---|
| Open the page and change it | **Quotes, orders and clients** with **Manage** |

Someone without **Manage** doesn't get the gear and is sent back to **Quotes**. Changes wait for **Save** at the bottom of the page, see [Save your changes](Settings-General.md#save-your-changes).

The same costs also feed the cost of a print, a project and the stats, not only quotes. Works the same with or without a hub.

## Before you start

- Give each printer a purchase price on its page, or the wear stays `0`. See [Printers](Printers.md).
- Put a price on your spools or materials for the material cost. See [Filament](Filament.md).

## Costs

The first card holds the rates a new quote starts from. Your currency and the energy price are in [Settings](Settings-General.md#general).

| Field | What it means | Required | Example |
|---|---|---|---|
| **Labor rate (per hour)** | The rate a new quote's labor per print starts with | No | `10.00` |
| **Project labor rate (per hour)** | The rate a new quote's [project labor](Quotes.md#pricing) starts with: work done once, such as design or setup | No | `35.00` |
| **Failure margin % (pricing calculator)** | The failure margin a new quote starts with | No | `5` |
| **Markup % on production cost (quotes)** | The markup a new quote starts with | No | `30` |

Out of the box they are `10` and `35`. All four are only starting values. Each quote has its own, and a saved quote keeps its own. See [Pricing](Quotes.md#pricing) for how they are used.

## Printers

| Field | What it means | Required | Example |
|---|---|---|---|
| **Count printers in costs** | **Off** leaves printer wear and maintenance out of every cost. Each printer can override it. Accessories follow their own setting | No | On |
| **Include maintenance in costs** | Spreads what you logged on maintenance tasks over the printer's runtime. Each printer can override it | No | On |

**Wear per hour** is the purchase price divided by the lifetime. The lifetimes are in [Printers settings](Printers-Settings.md#general); a line under the cards links there, for people who may change them. A printer bought for `360.00` with a lifetime of `3000` hours costs `0.12` per hour. A printer with no purchase price has no wear.

**Maintenance per hour** is what you have logged on its maintenance tasks, divided by the hours it has run so far. It grows more exact as you log.

## Accessories

| Field | What it means | Required | Example |
|---|---|---|---|
| **Count accessories in costs** | **On**: prints made while an accessory was on the printer pay its wear and maintenance too | No | On |
| **Include maintenance in costs** | Spreads what you logged on an accessory's maintenance tasks over its runtime | No | On |

An accessory's own **Count in costs** and maintenance switch win over these. See [Accessories](Accessories.md).

## Per plate

These switches, and the lifetimes, are where each plate's [Production cost](Projects.md#production-cost) starts, in a project's Print setup and on a quote. There a plate, or all plates at once, can switch printer wear, accessory wear, maintenance and energy on or off, and change the lifetime hours, for that estimate only. Prints you recorded always follow the settings here.

## How each value reaches a price

| Value | Where it shows |
|---|---|
| **Labor rate**, **Project labor rate**, **Failure margin**, **Markup** | The starting values of a new quote's **Pricing** |
| **Count printers in costs**, maintenance, and **Printer lifetime** ([Printers settings](Printers-Settings.md#general)) | **Printer wear** and **Maintenance** in a print, a project and a quote. A project's estimate and a quote use the printer's rate with the accessories on it now, unless a plate's [Production cost](Projects.md#production-cost) changes it |
| Accessory settings | The same lines, for prints made with the accessory installed |

A change applies to costs worked out from now on. A print's cost, and the cost on a project, are always worked out from today's settings. A saved quote's total in the list stays as saved until you open it and press **Save changes**.

## Common tasks

### Leave printer wear out of every price

1. Open the gear, then **Printers**.
2. Switch off **Count printers in costs**.
3. A printer that sets its own **Count in costs** still counts.

### Change what a new quote starts with

1. Open the gear, then **Costs**.
2. Set **Labor rate (per hour)**, **Project labor rate (per hour)**, **Failure margin %** and **Markup %**.
3. Open **New quote**. The **Pricing** fields have the new values.

## Related settings

- A printer's own **Count in costs**, **Lifetime (hours)** and maintenance switch are on [Printers](Printers.md).
- An accessory's are on [Accessories](Accessories.md).
- The default printer for estimates and the printer and accessory lifetimes are in [Printers settings](Printers-Settings.md).
- Order statuses have their own settings page.
- Taxes are in [Accounting settings](Accounting-Settings.md); how the quote document looks is in [Documents](Documents.md).

## Limits and tips

- Use the same currency for your prices, spools and what you charge. The app doesn't convert between currencies.
- A lifetime of `0` turns wear off, which makes quotes cheaper than the real cost. Set a lifetime you believe.
- The failure margin and the markup are percents of the production cost only, not of labor.

## Problems and fixes

| What you see | What to do |
|---|---|
| The gear doesn't show | Your role has no **Manage** on **Quotes, orders and clients** |
| Wear stays `0` | The printer has no purchase price, **Count printers in costs** is off, the lifetime in [Printers settings](Printers-Settings.md#general) is `0`, or, in an estimate, the plate's [Production cost](Projects.md#production-cost) switches it off |
| The settings page can't load | Check that the app is running and reload |

## Related pages

- [Quotes](Quotes.md)
- [Printers](Printers.md)
- [Accessories](Accessories.md)
- [Printers settings](Printers-Settings.md)
