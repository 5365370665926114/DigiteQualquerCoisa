--!strict
-- Client: minimal HUD (idea box + MAKE IT REAL!) and a flight controller driven by a SERVER-granted attribute.
-- Plain Instances are used on purpose (no UI library has been vetted/vendored yet).
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")
local UserInputService = game:GetService("UserInputService")

local Network = require(ReplicatedStorage:WaitForChild("Shared").Network)
local submit = Network.remote("SubmitIdea")
local result = Network.remote("IdeaResult")

local player = Players.LocalPlayer
local gui = Instance.new("ScreenGui")
gui.Name = "TypeAnythingHUD"
gui.ResetOnSpawn = false
gui.IgnoreGuiInset = false
gui.Parent = player:WaitForChild("PlayerGui")

local NAVY, YELLOW, SOFT = Color3.fromRGB(20, 32, 54), Color3.fromRGB(255, 212, 59), Color3.fromRGB(245, 247, 252)
local STATUS_COLORS: { [string]: Color3 } = {
	done = Color3.fromRGB(54, 207, 131), partial = YELLOW, failed = Color3.fromRGB(255, 88, 105),
	rejected = Color3.fromRGB(255, 88, 105), incompatible = Color3.fromRGB(149, 101, 245), cooldown = Color3.fromRGB(56, 168, 255),
}

local function round(inst: GuiObject, radius: number)
	local c = Instance.new("UICorner")
	c.CornerRadius = UDim.new(0, radius)
	c.Parent = inst
end

local card = Instance.new("Frame")
card.AnchorPoint = Vector2.new(0.5, 1)
card.Position = UDim2.new(0.5, 0, 1, -16)
card.Size = UDim2.new(0.9, 0, 0, 120)
card.BackgroundColor3 = NAVY
card.BackgroundTransparency = 0.05
card.Parent = gui
round(card, 18)
local limit = Instance.new("UISizeConstraint")
limit.MaxSize = Vector2.new(720, 160)
limit.Parent = card

local status = Instance.new("TextLabel")
status.BackgroundTransparency = 1
status.Position = UDim2.new(0, 14, 0, 6)
status.Size = UDim2.new(1, -28, 0, 44)
status.TextXAlignment = Enum.TextXAlignment.Left
status.TextYAlignment = Enum.TextYAlignment.Top
status.TextWrapped = true
status.Font = Enum.Font.GothamMedium
status.TextSize = 14
status.TextColor3 = SOFT
status.Text = "Your imagination. Your reality."
status.Parent = card

local box = Instance.new("TextBox")
box.Position = UDim2.new(0, 12, 1, -58)
box.Size = UDim2.new(1, -180, 0, 46)
box.BackgroundColor3 = Color3.fromRGB(14, 26, 46)
box.TextColor3 = SOFT
box.PlaceholderText = "Type anything… “Create a giant purple cat”"
box.PlaceholderColor3 = Color3.fromRGB(140, 150, 170)
box.Font = Enum.Font.GothamBold
box.TextSize = 16
box.ClearTextOnFocus = false
box.Text = ""
box.TextXAlignment = Enum.TextXAlignment.Left
box.Parent = card
round(box, 12)

local button = Instance.new("TextButton")
button.AnchorPoint = Vector2.new(1, 0)
button.Position = UDim2.new(1, -12, 1, -58)
button.Size = UDim2.new(0, 156, 0, 46)
button.BackgroundColor3 = YELLOW
button.TextColor3 = NAVY
button.Font = Enum.Font.GothamBlack
button.TextSize = 16
button.Text = "MAKE IT REAL!"
button.AutoButtonColor = true
button.Parent = card
round(button, 12)

local busy = false
local function send()
	local text = box.Text
	if busy or #text == 0 or #text > 240 then return end
	busy = true
	status.Text = "Sending to the server…" -- real state: waiting for the server reply
	status.TextColor3 = SOFT
	submit:FireServer(text)
	task.delay(8, function() busy = false end)
end
button.Activated:Connect(send)
box.FocusLost:Connect(function(enter) if enter then send() end end)

result.OnClientEvent:Connect(function(payload: any)
	busy = false
	if type(payload) ~= "table" then return end
	status.Text = tostring(payload.message or "")
	status.TextColor3 = STATUS_COLORS[payload.status] or SOFT
	if payload.status == "done" or payload.status == "partial" then box.Text = "" end
	local t = TweenService:Create(button, TweenInfo.new(0.15), { Size = UDim2.new(0, 164, 0, 50) })
	t:Play()
	t.Completed:Once(function() TweenService:Create(button, TweenInfo.new(0.15), { Size = UDim2.new(0, 156, 0, 46) }):Play() end)
end)

-- Flight controller: only active while the SERVER has set TA_Flight on this player.
local velocity: LinearVelocity? = nil
RunService.RenderStepped:Connect(function()
	local char = player.Character
	local root = char and char:FindFirstChild("HumanoidRootPart") :: BasePart?
	local humanoid = char and char:FindFirstChildOfClass("Humanoid")
	if not root or not humanoid then return end
	if player:GetAttribute("TA_Flight") == true then
		if not velocity then
			local att = Instance.new("Attachment")
			att.Parent = root
			local lv = Instance.new("LinearVelocity")
			lv.Attachment0 = att
			lv.MaxForce = 1e6
			lv.RelativeTo = Enum.ActuatorRelativeTo.World
			lv.Parent = root
			velocity = lv
		end
		local up = if humanoid.Jump or UserInputService:IsKeyDown(Enum.KeyCode.Space) then 1 else 0
		local down = if UserInputService:IsKeyDown(Enum.KeyCode.LeftShift) then 1 else 0
		local move = humanoid.MoveDirection * 50
		;(velocity :: LinearVelocity).VectorVelocity = Vector3.new(move.X, (up - down) * 40, move.Z)
	elseif velocity then
		velocity:Destroy()
		velocity = nil
	end
end)
