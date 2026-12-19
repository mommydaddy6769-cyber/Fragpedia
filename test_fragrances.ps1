$tests = @(
    '{"name":"Liquid Brun","brand":"French Avenue"}',
    '{"name":"Khamrah Qahwa","brand":"Lattafa Perfumes"}',
    '{"name":"Supremacy Collector`"s Edition","brand":"Afnan"}',
    '{"name":"Hawas Ice","brand":"Rasasi"}',
    '{"name":"Bleu de Chanel Eau de Toilette","brand":"Chanel"}',
    '{"name":"Bleu de Chanel Eau de Parfum","brand":"Chanel"}',
    '{"name":"Bleu de Chanel Parfum","brand":"Chanel"}',
    '{"name":"Creed Aventus","brand":"Creed"}',
    '{"name":"Tobacco Vanille","brand":"Tom Ford"}',
    '{"name":"Le Male Eau de Toilette","brand":"Jean Paul Gaultier"}',
    '{"name":"Le Male Le Parfum","brand":"Jean Paul Gaultier"}',
    '{"name":"Acqua di Gio","brand":"Giorgio Armani"}',
    '{"name":"Invictus","brand":"Paco Rabanne"}',
    '{"name":"1 Million","brand":"Paco Rabanne"}',
    '{"name":"La Nuit de L`"Homme","brand":"Yves Saint Laurent"}',
    '{"name":"Y Eau de Toilette","brand":"Yves Saint Laurent"}',
    '{"name":"Y Eau de Parfum","brand":"Yves Saint Laurent"}',
    '{"name":"Dior Homme Intense","brand":"Dior"}',
    '{"name":"Baccarat Rouge 540","brand":"Maison Francis Kurkdjian"}',
    '{"name":"Layton","brand":"Parfums de Marly"}'
)
foreach ($t in $tests) {
    $result = Invoke-WebRequest -Uri "http://localhost:3000/api/verify-notes" -Method POST -ContentType "application/json" -Body $t -UseBasicParsing -ErrorAction SilentlyContinue
    if ($result -and $result.StatusCode -eq 200) { Write-Host "OK $t" } else { Write-Host "FAIL $t" }
}