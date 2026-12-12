--!strict
-- Text helpers shared by the interpreter: accent stripping, tokenizing and typo-tolerant distance.
local TextUtil = {}

local ACCENTS: { [string]: string } = {
	["á"] = "a", ["à"] = "a", ["â"] = "a", ["ã"] = "a", ["ä"] = "a", ["é"] = "e", ["è"] = "e", ["ê"] = "e", ["ë"] = "e",
	["í"] = "i", ["ì"] = "i", ["î"] = "i", ["ï"] = "i", ["ó"] = "o", ["ò"] = "o", ["ô"] = "o", ["õ"] = "o", ["ö"] = "o",
	["ú"] = "u", ["ù"] = "u", ["û"] = "u", ["ü"] = "u", ["ç"] = "c", ["ñ"] = "n",
}

function TextUtil.normalize(s: string): string
	local out = string.lower(s)
	for from, to in pairs(ACCENTS) do
		out = string.gsub(out, from, to)
	end
	return out
end

function TextUtil.tokenize(s: string): { string }
	local tokens = {}
	for word in string.gmatch(TextUtil.normalize(s), "[%w]+") do
		table.insert(tokens, word)
	end
	return tokens
end

-- Optimal string alignment distance (Damerau-Levenshtein restricted).
function TextUtil.distance(a: string, b: string): number
	local al, bl = #a, #b
	if a == b then
		return 0
	end
	if math.abs(al - bl) > 2 then
		return 3
	end
	local d: { { number } } = {}
	for i = 0, al do
		d[i] = { [0] = i }
	end
	for j = 0, bl do
		d[0][j] = j
	end
	for i = 1, al do
		for j = 1, bl do
			local cost = if string.sub(a, i, i) == string.sub(b, j, j) then 0 else 1
			d[i][j] = math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
			if i > 1 and j > 1 and string.sub(a, i, i) == string.sub(b, j - 1, j - 1) and string.sub(a, i - 1, i - 1) == string.sub(b, j, j) then
				d[i][j] = math.min(d[i][j], d[i - 2][j - 2] + 1)
			end
		end
	end
	return d[al][bl]
end

local NUMBERS: { [string]: number } = {
	dois = 2, tres = 3, quatro = 4, cinco = 5, seis = 6, sete = 7, oito = 8, nove = 9, dez = 10,
	two = 2, three = 3, four = 4, five = 5, six = 6, seven = 7, eight = 8, nine = 9, ten = 10,
	dos = 2, cuatro = 4, siete = 7, ocho = 8, nueve = 9, diez = 10,
}

function TextUtil.parseNumber(token: string?): number?
	if not token then
		return nil
	end
	local n = tonumber(token)
	if n and n >= 0 and n <= 999 and math.floor(n) == n then
		return n
	end
	return NUMBERS[token]
end

return TextUtil
