# QMT - TradingView 数据中继接口开发需求文档

## 1. 业务背景与目标
我们在 Mac 本地部署了一套原生的 TradingView (TV) 高级图表库，用于前端展示与策略分析。由于核心的高频/实时行情数据来源于部署在 Windows 设备上的 QMT（国金极速策略交易系统），我们需要在 Windows 设备上开发一个**数据中继服务 (Data Server)**。

此服务需要提取 QMT 的实时与历史行情，并转换为 TradingView 官方支持的 **UDF (Universal Datafeed) HTTP 协议** 格式，供 Mac 跨局域网直接调用。

## 2. 架构设计
- **服务端 (Windows + QMT)**：使用 Python (推荐 Flask 或 FastAPI) 运行一个本地 HTTP API 服务（例如绑定到 `0.0.0.0:8080`）。
- **客户端 (Mac + TV)**：前端图表库的 `datafeed` 将指向 `http://<Windows局域网IP>:8080`。图表会自动通过 HTTP GET 请求向 Windows 索取数据。
- **实时方案 (短轮询)**：UDF 协议默认使用短轮询机制（前端每隔 X 秒自动发起一次增量 `/history` 请求）。

---

## 3. 开发核心任务：实现四个 HTTP 接口

服务端必须支持跨域处理（重要！），即所有 HTTP 响应头必须包含：
```http
Access-Control-Allow-Origin: *
Access-Control-Allow-Methods: GET, POST, OPTIONS
Access-Control-Allow-Headers: Content-Type
```

接口规范如下：

### 3.1 `/config` (数据源配置)
**功能**：告诉 TV 前端当前服务器支持的周期和功能。
**请求方式**：`GET /config`
**返回值要求 (JSON)**：
```json
{
    "supported_resolutions": ["1", "5", "15", "30", "60", "240", "1D", "1W"],
    "supports_group_request": false,
    "supports_marks": false,
    "supports_search": true,
    "supports_timescale_marks": false
}
```

### 3.2 `/symbols` (品种详情解析)
**功能**：当图表请求加载某个品种时，返回该品种的交易时间、精度等格式。
**请求方式**：`GET /symbols?symbol=<品种代码>` (例如 `symbol=600519.SH`)
**返回值要求 (JSON)**：
```json
{
    "name": "600519.SH",
    "exchange-traded": "SSE",
    "exchange-listed": "SSE",
    "timezone": "Asia/Shanghai",
    "minmov": 1,
    "minmov2": 0,
    "pointvalue": 1,
    "session": "0930-1130,1300-1500",
    "has_intraday": true,
    "has_no_volume": false,
    "description": "贵州茅台",
    "type": "stock",
    "supported_resolutions": ["1", "5", "15", "30", "60", "240", "1D"],
    "pricescale": 100,
    "ticker": "600519.SH"
}
```
> [!NOTE] 关键字段解释
> `pricescale`: 填 `100` 代表价格保留两位小数（1/100）。若是期货根据品种设置对应的精度如 `1000` (三位小数)。
> `session`: 这里可用来控制股票的空白时间不会画K线，中国A股建议填 `"0930-1130,1300-1500"`。

### 3.3 `/history` (核心：历史与实时 K 线数据获取)
**功能**：依据 QMT 数据，输出 K 线数组。这也是图表自动轮询刷新实时的接口。
**请求方式**：`GET /history?symbol=<代码>&resolution=<周期>&from=<开始时间戳>&to=<结束时间戳>`
- `resolution`："1"代表1分钟，"1D"代表日线，"60"代表小时线。
- `from`和`to`：Unix 时间戳（秒级），如 `1609459200`。

**开发逻辑**：
通过 QMT 的 `get_market_data_ex` 或相似获取数据的接口 截取对应时间段的数据，组装为**列式数组**。

**返回值要求 (JSON)**：
如果有数据，必须必须返回如下结构：
```json
{
    "s": "ok",
    "t": [1609468800, 1609468860, 1609468920],        // Unix时间戳数组，注意TV要求只填 秒数，不要毫秒
    "o": [2000.10, 2001.00, 2005.50],               // 开盘价数组
    "h": [2005.00, 2005.00, 2010.00],               // 最高价数组
    "l": [1999.00, 2000.50, 2005.00],               // 最低价数组
    "c": [2001.00, 2005.50, 2008.00],               // 收盘价数组
    "v": [1500, 2100, 3000]                         // 成交量数组
}
```
如果没有数据，或者请求的时间内无交易记录：
```json
{
    "s": "no_data"
}
```

### 3.4 `/time` (服务器时间同步)
**功能**：对齐 Mac 终端和 Windows 终端的时间差异。
**请求方式**：`GET /time`
**返回值要求 (纯文本/数字)**：当前服务器的 Unix 时间戳（秒级）。
例如：`1672531200`

---

## 4. 给开发者的避坑指南 & 提示

> [!WARNING] 时间戳转换细节
> QMT 跑出的时间通常是由 Python DataFrame 的 DataFrame index (即本地的 DateTime 甚至 String 形式)。在打包发给 Mac 的 TradingView 时，**必需严格把这个时间转为标准的基于 GMT (UTC 0时区) 的 Unix 时间戳（纯数字、以秒为单位）**。例如北京时间 `2024-01-01 09:30:00`，绝对秒数为 `1704072600`。

> [!TIP] 数组长度对齐和顺序
> `/history` 接口返回的数组 `t, o, h, l, c, v`，每一个数组内的元素必须严格按照时间**从旧到新 (升序)** 排序。且以上 6 个数组的长度必须完全一致！

> [!IMPORTANT] 实时的实现原理 (短轮询技术)
> 在满足了以上的 `/history` 后，当 K 线走到今天最新的位置（意味着请求的 `to` 时间戳大于或者等于当前时间），图表前端 TV 库内部的机制会自动触发轮询任务（通常是不到 1 秒发起一次 `/history` 增量请求）。
> 你只需要依然根据这个 `history` 请求去 QMT 的缓存（比如用 `get_snapshot`）里，把最新的一根完整/未走完的 K 线按照上述的数组原样发回来，TV 就会自动在图表末尾去让 K 线随价格上下跳动（如果是最新的这分钟没走完，收盘价就是最新价）。

---
## 5. 本地联调测试方案 (Windows单机测试)
1. 启动你在 Windows 写的 Python Web 服务，并绑定 IP 为 `0.0.0.0:8080` (确保放开防火墙端口)。
2. 直接在 Windows 的浏览器里访问类似路径来验证：
`http://127.0.0.1:8080/history?symbol=600519.SH&resolution=1D&from=1704067200&to=1704153600`
3. 若浏览器能看到一串数字 `{"s": "ok", "t": [...], ...}` 且不存在跨域报错，任务即告完成。
4. 提供该 Windows 的固定局域网 IP 给 Mac 侧的工程师。
