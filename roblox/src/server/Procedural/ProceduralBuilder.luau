--!strict
-- Level-3 generation: entities and buildings built from primitive Parts only (no external assets).
local Catalog = require(game:GetService("ReplicatedStorage").Shared.Registry.Catalog)

local ProceduralBuilder = {}

local function part(parent: Instance, name: string, size: Vector3, cf: CFrame, color: Color3, material: Enum.Material?, shape: Enum.PartType?): Part
	local p = Instance.new("Part")
	p.Name = name
	p.Size = size
	p.CFrame = cf
	p.Color = color
	p.Material = material or Enum.Material.SmoothPlastic
	p.Shape = shape or Enum.PartType.Block
	p.Anchored = true
	p.CanCollide = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Parent = parent
	return p
end

local function darker(c: Color3, f: number): Color3
	return Color3.new(c.R * f, c.G * f, c.B * f)
end

function ProceduralBuilder.creature(entry: Catalog.Entry, color: Color3, origin: CFrame): Model
	local m = Instance.new("Model")
	m.Name = entry.key
	local s = entry.size
	local body = part(m, "Body", Vector3.new(s.X, s.Y * 0.55, s.Z * 0.6), origin * CFrame.new(0, s.Y * 0.55, 0), color)
	local head = part(m, "Head", Vector3.new(s.X * 0.8, s.Y * 0.45, s.X * 0.8), origin * CFrame.new(0, s.Y * 0.9, -s.Z * 0.38), color, nil, entry.shape == "blob" and Enum.PartType.Ball or nil)
	for _, side in { -1, 1 } do
		part(m, "Eye", Vector3.new(0.25, 0.25, 0.1) * (s.X / 2), head.CFrame * CFrame.new(side * s.X * 0.18, s.Y * 0.05, -s.X * 0.41), Color3.new(0.1, 0.1, 0.15), Enum.Material.Neon)
	end
	if entry.shape == "quadruped" then
		for _, sx in { -1, 1 } do
			for _, sz in { -1, 1 } do
				part(m, "Leg", Vector3.new(s.X * 0.22, s.Y * 0.4, s.X * 0.22), origin * CFrame.new(sx * s.X * 0.32, s.Y * 0.2, sz * s.Z * 0.22), darker(color, 0.8))
			end
		end
		part(m, "Tail", Vector3.new(s.X * 0.15, s.X * 0.15, s.Z * 0.35), origin * CFrame.new(0, s.Y * 0.7, s.Z * 0.45) * CFrame.Angles(math.rad(-30), 0, 0), darker(color, 0.85))
	elseif entry.shape == "biped" then
		part(m, "LegL", Vector3.new(s.X * 0.35, s.Y * 0.4, s.Z * 0.6), origin * CFrame.new(-s.X * 0.2, s.Y * 0.2, 0), darker(color, 0.8))
		part(m, "LegR", Vector3.new(s.X * 0.35, s.Y * 0.4, s.Z * 0.6), origin * CFrame.new(s.X * 0.2, s.Y * 0.2, 0), darker(color, 0.8))
	end
	if entry.flies then
		for _, side in { -1, 1 } do
			part(m, "Wing", Vector3.new(s.X * 1.2, 0.2, s.Z * 0.5), origin * CFrame.new(side * s.X * 0.9, s.Y * 0.9, 0) * CFrame.Angles(0, 0, side * math.rad(20)), Color3.fromRGB(245, 247, 252), Enum.Material.SmoothPlastic)
		end
	end
	m.PrimaryPart = body
	return m
end

function ProceduralBuilder.house(color: Color3, floors: number, origin: CFrame): Model
	local m = Instance.new("Model")
	m.Name = "house"
	local w, h = 14, 7
	local body
	for f = 0, floors - 1 do
		local p = part(m, "Floor" .. f, Vector3.new(w, h, w), origin * CFrame.new(0, h * f + h / 2, 0), color)
		body = body or p
		for _, side in { -1, 1 } do
			part(m, "Window", Vector3.new(3, 3, 0.2), origin * CFrame.new(side * 3.5, h * f + 4, w / 2 + 0.05), Color3.fromRGB(191, 227, 255), Enum.Material.Glass)
		end
	end
	local roof = Instance.new("WedgePart")
	roof.Name = "Roof"
	roof.Size = Vector3.new(w + 1, 5, w / 2 + 1)
	roof.Anchored = true
	roof.Color = Color3.fromRGB(201, 79, 61)
	roof.CFrame = origin * CFrame.new(0, h * floors + 2.5, w / 4) * CFrame.Angles(0, math.rad(180), 0)
	roof.Parent = m
	local roof2 = roof:Clone()
	roof2.CFrame = origin * CFrame.new(0, h * floors + 2.5, -w / 4)
	roof2.Parent = m
	part(m, "Door", Vector3.new(3, 5, 0.3), origin * CFrame.new(0, 2.5, w / 2 + 0.1), Color3.fromRGB(138, 90, 60))
	m.PrimaryPart = body
	return m
end

return ProceduralBuilder
