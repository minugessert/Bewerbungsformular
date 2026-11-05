
$(document).ready(function () {

    // ========================================
    // KOORDINATEN
    // ========================================

    const LAT = 47.3769;
    const LON = 8.5417;

    const WINT_LAT = 47.4988;
    const WINT_LON = 8.7237;

    let map = null;
    let mapMarker = null;
    let stationsCache = null;
    let stationsRequest = null;


    // ========================================
    // 1. KATZENBILD
    // ========================================

    $("#cat-button").click(function () {

        $("#cat-result").text("Bild wird geladen...");

        $.getJSON(
            "https://api.thecatapi.com/v1/images/search"
        )
        .done(function (data) {

            const url = data[0]?.url;

            if (!url) {
                $("#cat-result").text("Kein Bild gefunden.");
                return;
            }

            const image = $("<img>")
                .attr("src", url)
                .attr("alt", "Zufälliges Katzenbild")
                .addClass("img-fluid rounded");

            image.on("error", function () {
                $("#cat-result").text(
                    "Bild konnte nicht angezeigt werden."
                );
            });

            $("#cat-result").empty().append(image);

        })
        .fail(function () {
            $("#cat-result").text(
                "Katzenbild konnte nicht geladen werden."
            );
        });

    });


    // ========================================
    // 2. BITCOIN-PREIS
    // ========================================

    $("#bitcoin-button").click(function () {

        $("#bitcoin-result").text("Preis wird geladen...");

        $.getJSON(
            "https://api.coingecko.com/api/v3/simple/price",
            {
                ids: "bitcoin",
                vs_currencies: "usd,chf"
            }
        )
        .done(function (data) {

            if (!data.bitcoin) {
                $("#bitcoin-result").text(
                    "Keine Preisdaten verfügbar."
                );
                return;
            }

            const usd = new Intl.NumberFormat("en-US", {
                style: "currency",
                currency: "USD"
            }).format(data.bitcoin.usd);

            const chf = new Intl.NumberFormat("de-CH", {
                style: "currency",
                currency: "CHF"
            }).format(data.bitcoin.chf);

            $("#bitcoin-result").empty().append(
                $("<div>")
                    .addClass("price-value")
                    .text("USD: " + usd),
                $("<div>")
                    .addClass("price-value")
                    .text("CHF: " + chf)
            );

        })
        .fail(function (xhr) {

            const message = xhr.status === 429
                ? "Zu viele Anfragen. Bitte später erneut versuchen."
                : "Bitcoin-Preis konnte nicht geladen werden.";

            $("#bitcoin-result").text(message);
        });

    });


    // ========================================
    // 3. WETTER ZÜRICH
    // ========================================

    $("#weather-button").click(function () {

        $("#weather-result").text("Wetter wird geladen...");

        $.getJSON(
            "https://api.open-meteo.com/v1/forecast",
            {
                latitude: LAT,
                longitude: LON,
                daily: "temperature_2m_max,temperature_2m_min,precipitation_sum",
                forecast_days: 1,
                timezone: "Europe/Zurich"
            }
        )
        .done(function (data) {

            const daily = data.daily;

            if (!daily ||
                daily.temperature_2m_max?.[0] == null ||
                daily.temperature_2m_min?.[0] == null ||
                daily.precipitation_sum?.[0] == null) {

                $("#weather-result").text(
                    "Keine Wetterdaten verfügbar."
                );
                return;
            }

            $("#weather-result").empty().append(
                $("<div>").addClass("weather-info").append(
                    $("<strong>").text("Zürich, CH"),
                    $("<div>").text(
                        "Tmax: " +
                        daily.temperature_2m_max[0] + " °C"
                    ),
                    $("<div>").text(
                        "Tmin: " +
                        daily.temperature_2m_min[0] + " °C"
                    ),
                    $("<div>").text(
                        "Niederschlag: " +
                        daily.precipitation_sum[0] + " mm"
                    )
                )
            );

        })
        .fail(function () {
            $("#weather-result").text(
                "Wetterdaten konnten nicht geladen werden."
            );
        });

    });


    // ========================================
    // 4. STROM-TANKSTELLEN
    // ========================================

    // Offizieller GeoJSON-Datensatz des BFE
    // Ladestationen sind nach Standorten gruppiert.

    const CHARGING_URL =
        "https://data.geo.admin.ch/" +
        "ch.bfe.ladestellen-elektromobilitaet/" +
        "data/ch.bfe.ladestellen-elektromobilitaet_de.json";


    // Entfernung zwischen zwei Orten berechnen

    function distanceKm(lat1, lon1, lat2, lon2) {

        const rad = Math.PI / 180;

        const dLat = (lat2 - lat1) * rad;
        const dLon = (lon2 - lon1) * rad;

        const a =
            Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * rad) *
            Math.cos(lat2 * rad) *
            Math.sin(dLon / 2) ** 2;

        return 6371 * 2 * Math.atan2(
            Math.sqrt(a),
            Math.sqrt(1 - a)
        );
    }


    // Text aus verschiedenen Datenfeldern lesen

    function getText(value) {

        if (typeof value === "string") {
            return value;
        }

        if (typeof value === "number") {
            return String(value);
        }

        if (Array.isArray(value)) {
            return value.map(getText)
                .filter(Boolean)
                .join(", ");
        }

        if (value && typeof value === "object") {
            return getText(
                value.de ||
                value.value ||
                value.text ||
                value.name ||
                ""
            );
        }

        return "";
    }


    // GeoJSON-Daten in eine Liste umwandeln

    function normalizeStations(data) {

        if (!Array.isArray(data.features)) {
            throw new Error(
                "Unerwartetes GeoJSON-Datenformat."
            );
        }

        const stations = [];
        const seen = new Set();

        data.features.forEach(function (feature) {

            const geometry = feature.geometry;
            const p = feature.properties || {};
            console.log("LADESTATION API-DATEN:", p);

            if (!geometry ||
                geometry.type !== "Point" ||
                !Array.isArray(geometry.coordinates)) {
                return;
            }

            // GeoJSON: longitude zuerst, latitude danach
            const lon = Number(geometry.coordinates[0]);
            const lat = Number(geometry.coordinates[1]);

            if (!Number.isFinite(lat) ||
                !Number.isFinite(lon)) {
                return;
            }

            // Nur Standorte in der Schweiz
            if (lat < 45 || lat > 48 ||
                lon < 5 || lon > 11) {
                return;
            }

            // Gleiche Koordinaten nicht mehrfach anzeigen
            const key = lat.toFixed(6) + "," +
                        lon.toFixed(6);

            if (seen.has(key)) {
                return;
            }

            seen.add(key);


            const name = getText(
                p.ChargingStationNames ||
                p.chargingStationNames ||
                p.station_name ||
                p.stationName ||
                p.StationName ||
                p.EVSEName ||
                p.EVSEID ||
                p.operator_name ||
                p.OperatorName ||
                p.operatorName ||
                p.name ||
                p.Name ||
                p.title
            ) || "Ladestation";

            const address = getText(
                p.AddressInfo?.Title ||
                p.AddressInfo?.AddressLine1 ||
                p.address ||
                p.Address ||
                p.street ||
                p.Street ||
                p.streetName ||
                p.location
            );


            stations.push({
                lat: lat,
                lon: lon,
                name: name,
                address: address
            });
        });

        return stations;
    }


    // Stationsdaten einmalig laden

    function loadStations() {

        if (stationsCache !== null) {
            return $.Deferred()
                .resolve(stationsCache)
                .promise();
        }

        if (stationsRequest !== null) {
            return stationsRequest;
        }

        stationsRequest = $.getJSON(CHARGING_URL)
            .then(function (data) {

                const stations = normalizeStations(data);

                if (stations.length === 0) {
                    throw new Error(
                        "Keine gültigen Stationen gefunden."
                    );
                }

                stationsCache = stations;

                console.log(
                    "Ladestationen geladen:",
                    stations.length
                );

                return stations;
            });

        stationsRequest.always(function () {
            stationsRequest = null;
        });

        return stationsRequest;
    }


    // Die 5 nächsten Stationen anzeigen

    function showNearest(lat, lon, locationName) {

        $("#charging-result").text(
            "Ladestationen werden gesucht..."
        );

        loadStations()
        .done(function (stations) {

            const closest = stations
                .map(function (station) {

                    return {
                        ...station,
                        distance: distanceKm(
                            lat,
                            lon,
                            station.lat,
                            station.lon
                        )
                    };

                })
                .sort(function (a, b) {
                    return a.distance - b.distance;
                })
                .slice(0, 5);

            if (closest.length === 0) {
                $("#charging-result").text(
                    "Keine Ladestationen gefunden."
                );
                return;
            }

            const list = $("<ol>")
                .addClass("station-list");

            closest.forEach(function (station) {

                const item = $("<li>");

                const button = $("<button>")
                    .attr("type", "button")
                    .addClass("station-link")
                    .text(station.name);

                // Klick auf Station öffnet die Karte
                button.click(function () {

                    showMap(
                        station.lat,
                        station.lon,
                        station.name
                    );
                });

                item.append(button);

                if (station.address) {
                    item.append(
                        $("<div>")
                            .addClass("station-details")
                            .text(station.address)
                    );
                }

                item.append(
                    $("<div>")
                        .addClass("station-details")
                        .text(
                            station.distance.toFixed(2) +
                            " km entfernt (Luftlinie)"
                        )
                );

                list.append(item);
            });

            // Platzhalter vollständig ersetzen
            $("#charging-result").empty().append(
                $("<strong>")
                    .addClass("station-heading")
                    .text(
                        "5 nächste Ladestationen zu " +
                        locationName
                    ),
                list
            );

        })
        .fail(function (error) {

            console.error(
                "Fehler beim Laden der Ladestationen:",
                error
            );

            $("#charging-result").text(
                "Ladestationen konnten nicht geladen " +
                "oder verarbeitet werden."
            );
        });
    }


    // Standard: Winterthur

    $("#charging-button").click(function () {

        showNearest(
            WINT_LAT,
            WINT_LON,
            "Winterthur"
        );

    });


    // ========================================
    // 5. PLZ- UND ORTSSUCHE
    // ========================================

    function searchLocation(query) {

        return $.getJSON(
            "https://api3.geo.admin.ch/rest/services/api/SearchServer",
            {
                searchText: query,
                type: "locations",
                origins: "zipcode,gg25",
                limit: 20
            }
        )
        .then(function (data) {

            const results = data.results || [];

            const match = results.find(function (result) {

                const a = result.attrs || {};

                return a.lat != null &&
                       a.lon != null &&
                       Number.isFinite(Number(a.lat)) &&
                       Number.isFinite(Number(a.lon));
            });

            if (!match) {
                throw new Error("Ort nicht gefunden.");
            }

            return {
                lat: Number(match.attrs.lat),
                lon: Number(match.attrs.lon)
            };
        });
    }


    // PLZ suchen

    $("#postcode-button").click(function () {

        const postcode = $("#postcode-input")
            .val()
            .trim();

        if (!/^\d{4}$/.test(postcode)) {

            $("#charging-result").text(
                "Bitte eine vierstellige Schweizer PLZ eingeben."
            );
            return;
        }

        $("#charging-result").text(
            "Suche Ladestationen bei PLZ " +
            postcode + "..."
        );

        searchLocation(postcode)
        .done(function (location) {

            showNearest(
                location.lat,
                location.lon,
                "PLZ " + postcode
            );

        })
        .fail(function () {

            $("#charging-result").text(
                "Postleitzahl konnte nicht gefunden werden."
            );
        });
    });


    // Enter-Taste startet PLZ-Suche

    $("#postcode-input").on("keydown", function (event) {

        if (event.key === "Enter") {
            $("#postcode-button").click();
        }

    });


    // ========================================
    // 6. LEAFLET-KARTE
    // ========================================

    function showMap(lat, lon, label) {

        $("#map-result").addClass("d-none");
        $("#map").removeClass("d-none");

        if (map === null) {

            map = L.map("map").setView(
                [lat, lon],
                13
            );

            L.tileLayer(
                "https://wmts.geo.admin.ch/1.0.0/" +
                "ch.swisstopo.pixelkarte-farbe/" +
                "default/current/3857/{z}/{x}/{y}.jpeg",
                {
                    attribution: "&copy; swisstopo",
                    maxZoom: 18
                }
            ).addTo(map);

        } else {

            map.setView([lat, lon], 15);
        }

        if (mapMarker !== null) {
            map.removeLayer(mapMarker);
        }

        mapMarker = L.marker([lat, lon])
            .addTo(map)
            .bindPopup(label)
            .openPopup();

        setTimeout(function () {
            map.invalidateSize();
        }, 150);

        document.getElementById("map").scrollIntoView({
            behavior: "smooth",
            block: "center"
        });
    }


    // Karte auf Zürich zentrieren

    $("#map-button").click(function () {

        showMap(
            LAT,
            LON,
            "Zürich"
        );

    });


    // Karte nach Ort suchen

    $("#place-button").click(function () {

        const place = $("#place-input").val().trim();

        if (!place) {
            alert("Bitte einen Ort eingeben.");
            return;
        }

        searchLocation(place)
        .done(function (location) {

            showMap(
                location.lat,
                location.lon,
                place
            );

        })
        .fail(function () {

            alert("Ort konnte nicht gefunden werden.");
        });
    });


// ========================================
// API 8: Zufälliger Witz
// ========================================

$("#joke-button").on("click", function () {

    $("#joke-result").text("Witz wird geladen...");

    $.getJSON(
        "https://official-joke-api.appspot.com/random_joke"
    )
        .done(function (data) {

            const ausgabe = $("#joke-result").empty();

            ausgabe.append(
                $("<p>").text(data.setup)
            );

            ausgabe.append(
                $("<strong>").text(data.punchline)
            );

        })
        .fail(function () {
            $("#joke-result").text(
                "Fehler beim Laden des Witzes."
            );
        });

});
    // Enter-Taste startet Ortssuche

    $("#place-input").on("keydown", function (event) {

        if (event.key === "Enter") {
            $("#place-button").click();
        }

    });

});
