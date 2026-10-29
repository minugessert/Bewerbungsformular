$(document).ready(function() {

    $("#cat-button").click(function() {

        $.getJSON("https://api.thecatapi.com/v1/images/search", function(data) {

            const imageUrl = data[0].url;

            $("#cat-result").empty();

            $("<img>")
                .attr("src", imageUrl)
                .attr("alt", "Zufälliges Katzenbild")
                .addClass("img-fluid rounded")
                .appendTo("#cat-result");

        }).fail(function() {
            $("#cat-result").text("Das Katzenbild konnte nicht geladen werden.");
        });

    });

});
