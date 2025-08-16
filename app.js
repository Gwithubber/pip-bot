const { useState, useEffect, useRef } = React;

function App() {
  const [user, setUser] = useState(null);
  const [strategy, setStrategy] = useState("");
  const [status, setStatus] = useState("");
  const [balance, setBalance] = useState(null);
  const [pnlData, setPnlData] = useState([0, 0, 0, 0, 0]);
  const chartRef = useRef(null);

  // 🔧 REPLACE WITH YOUR RAILWAY URL AFTER DEPLOYMENT
  const backendUrl = "https://your-railway-app.up.railway.app";

  useEffect(() => {
    const savedUser = localStorage.getItem("pipbot_user");
    if (savedUser) {
      const userData = JSON.parse(savedUser);
      setUser(userData);
      if (userData.deriv_token) setBalance("Loading...");
    }
  }, []);

  // 🔐 Login with Email (creates internal session)
  const login = async () => {
    const email = prompt("Enter your email to continue:");
    if (!email) return;

    try {
      const res = await fetch(`${backendUrl}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: "pass" }),
      });

      if (res.ok) {
        const data = await res.json();
        const userData = { email, token: data.access_token };
        localStorage.setItem("pipbot_user", JSON.stringify(userData));
        setUser(userData);
        alert("✅ Logged in! Now enter your Deriv API token.");
      } else {
        alert("❌ Login failed. Check backend is running.");
      }
    } catch (err) {
      alert("⚠️ Cannot reach backend. Is your Railway app live?");
    }
  };

  // 💰 Save Deriv Token and Start Bot
  const saveDerivToken = async (token) => {
    if (!token.startsWith("at_")) {
      alert("❌ Invalid token. Must start with 'at_'");
      return;
    }

    try {
      const res = await fetch(`${backendUrl}/start_bot`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({ strategy: "over_under", deriv_token: token }),
      });

      const data = await res.json();
      if (data.status === "started" || data.status === "already_running") {
        const userData = {
          ...user,
          deriv_token: token,
          token_verified: true
        };
        localStorage.setItem("pipbot_user", JSON.stringify(userData));
        setUser(userData);
        fetchBalance(token);
        alert("✅ Connected to Deriv! Bot is running.");
      } else {
        alert("❌ Failed to start bot. Check logs.");
      }
    } catch (err) {
      alert("⚠️ Connection failed. Check backend URL and token.");
    }
  };

  // 💵 Fetch Balance
  const fetchBalance = async (token) => {
    try {
      const res = await fetch(`${backendUrl}/get_balance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deriv_token: token }),
      });
      const data = await res.json();
      if (data.balance) {
        setBalance(`${data.balance} ${data.currency}`);
      } else if (data.error) {
        setBalance("Error");
        console.error("Balance error:", data.error);
      }
    } catch (err) {
      setBalance("Error");
    }
  };

  // ▶️ Manual Start Bot (if needed)
  const startBot = async () => {
    if (!user.deriv_token) {
      alert("⚠️ Please enter your Deriv API token first.");
      return;
    }

    try {
      const res = await fetch(`${backendUrl}/start_bot`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({ strategy, deriv_token: user.deriv_token }),
      });
      const data = await res.json();
      setStatus(data.status);
      if (data.status === "started") alert(`🚀 Bot restarted with ${strategy}!`);
    } catch (err) {
      alert("⚠️ Failed to start bot.");
    }
  };

  // ⏹️ Stop Bot
  const stopBot = async () => {
    try {
      await fetch(`${backendUrl}/stop_bot`, {
        method: "POST",
        headers: { Authorization: `Bearer ${user.token}` },
      });
      setStatus("stopped");
      alert("🛑 Bot stopped.");
    } catch (err) {
      alert("⚠️ Could not stop bot.");
    }
  };

  // 📈 Simulate PnL Chart
  useEffect(() => {
    const interval = setInterval(() => {
      setPnlData(prev => {
        const newVal = prev[prev.length - 1] + (Math.random() - 0.4) * 0.8;
        const newArr = [...prev, newVal].slice(-5);
        if (chartRef.current) {
          chartRef.current.data.datasets[0].data = newArr;
          chartRef.current.update();
        }
        return newArr;
      });
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  // 🎨 Initialize Chart - FIXED DATA STRUCTURE
  useEffect(() => {
    if (user?.token_verified && !chartRef.current) {
      const ctx = document.getElementById("pnlChart")?.getContext("2d");
      if (!ctx) return;
      chartRef.current = new Chart(ctx, {
        type: "line",
        data: { // FIXED: Added missing 'data:' property
          labels: ["1", "2", "3", "4", "5"],
          datasets: [
            {
              label: "PnL ($)",
              data: pnlData, // FIXED: Corrected property name
              borderColor: "rgb(75, 192, 192)",
              tension: 0.1,
              fill: false,
            },
          ],
        },
        options: { responsive: true, maintainAspectRatio: false },
      });
    }
  }, [user?.token_verified]);

  return (
    <div className="max-w-lg mx-auto p-6 bg-white shadow-xl rounded-lg mt-8 mb-6 border border-gray-200">
      <h1 className="text-3xl font-extrabold text-center text-blue-700 mb-1">Pip-Bot</h1>
      <p className="text-center text-gray-600 text-sm mb-6">© 2025 Copyright by Mosa Mhlongo</p>

      {!user ? (
        <div className="text-center py-8">
          <p className="text-lg mb-6 text-gray-700">
            Free auto-trading bot for <strong>Deriv R-Series</strong> markets.
          </p>
          <button
            onClick={login}
            className="primary px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg shadow transition"
          >
            🔐 Login with Email
          </button>
        </div>
      ) : (
        <div>
          <div className="flex justify-between items-center mb-4">
            <p className="text-sm text-gray-600">Logged in as: <strong>{user.email}</strong></p>
            <button
              onClick={() => {
                localStorage.removeItem("pipbot_user");
                setUser(null);
                setBalance(null);
                setStrategy("");
              }}
              className="text-red-600 hover:text-red-800 text-xs font-medium"
            >
              Logout
            </button>
          </div>

          {/* 🔐 Deriv Token Input */}
          {!user.token_verified && (
            <div className="p-4 mb-4 bg-blue-50 border border-blue-200 rounded">
              <p className="text-sm text-blue-800 mb-2">
                🔐 Enter your <strong>Deriv API Token</strong>:
              </p>
              <input
                type="password"
                placeholder="at_xxxxxxxxxxxxxx"
                className="border p-2 w-full rounded text-sm"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    saveDerivToken(e.target.value.trim());
                  }
                }}
              />
              <p className="text-xs text-gray-500 mt-1">
                Get it:{" "}
                <a
                  href="https://app.deriv.com/Account/api-token"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600"
                >
                  app.deriv.com/Account/api-token
                </a>
              </p>
            </div>
          )}

          {/* 💰 Balance */}
          {user.token_verified && (
            <div className="text-center p-3 bg-green-50 border border-green-200 rounded mb-4">
              💰 Balance: <strong>{balance || "Updating..."}</strong>
            </div>
          )}

          {/* 🎯 Strategy Selector */}
          {user.token_verified && (
            <>
              <label className="block mb-2 font-semibold text-gray-700">Select Strategy</label>
              <select
                value={strategy}
                onChange={(e) => setStrategy(e.target.value)}
                className="border border-gray-300 p-3 w-full rounded-lg mb-6 focus:ring-2 focus:ring-blue-500"
              >
                <option value="">-- Choose Strategy --</option>
                <option value="over_under">🎯 Over/Under Last Digit</option>
              </select>

              <div className="flex gap-3 mb-6">
                <button
                  onClick={startBot}
                  disabled={!strategy}
                  className="success flex-1 py-3 bg-green-600 hover:bg-green-700 text-white font-medium rounded-lg disabled:opacity-50"
                >
                  ▶️ Start Bot
                </button>
                <button
                  onClick={stopBot}
                  className="danger flex-1 py-3 bg-red-600 hover:bg-red-700 text-white font-medium rounded-lg"
                >
                  ⏹️ Stop Bot
                </button>
              </div>
            </>
          )}

          {/* 📊 Performance Chart */}
          {user.token_verified && (
            <div className="mt-6">
              <h3 className="text-sm font-semibold mb-2">📊 Performance (Simulated PnL)</h3>
              <canvas id="pnlChart" width="400" height="200"></canvas>
            </div>
          )}

          {/* 📄 Status */}
          <div className="p-4 bg-gray-50 rounded-lg border text-center mt-4">
            <strong>Status:</strong> {status || "Idle"}
          </div>
        </div>
      )}

      <footer className="mt-8 pt-4 border-t border-gray-200 text-center text-xs text-gray-500">
        Pip-Bot © 2025 Copyright by Mosa Mhlongo.
        <br />
        Earn commission:{" "}
        <a
          href="https://deriv.com/go/?a=YOUR_AFFILIATE_ID"
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600"
        >
          Sign up via our link
        </a>
        . Not financial advice.
      </footer>
    </div>
  );
}

// 🚀 Render App
const container = document.getElementById("root");
const root = ReactDOM.createRoot(container);
root.render(<App />);