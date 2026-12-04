# Retrieve the Data

This guide explains how to access data offers through the DS2 Local Catalog and obtain the API endpoint and authorisation token required to retrieve data for your hackathon project.

## 1. Access the Local Catalog

1. Navigate to the **DS2 Portal** and log in using the credentials provided on the day of the hackathon.
2. Click on the **Dash** button and open the **Local Catalog** module.
3. Navigate to the **Consumer** section.
4. Select **My Acquired Assets**.

This page displays a list of all available data offers that you can retrieve data from.

![Image description](images/portal.png)

![Image description](images/acquired-assets.png)

## 2. Select a Data Offer

1. Identify the data offer you wish to use in your project.
2. Click on the **Data Offer** button to view its details.
3. Click on the **Request Access** button.

![Image description](images/request-access.png)

## 3. Initiate a Data Transfer

1. Select the **Use Saved Agreement** option.
2. Click on the **Transfer with Saved Agreement** button.
3. Once the transfer has been initiated, click on the **Fetch Data** button to obtain your API access credentials.

![Image description](images/trasnfer.png)

## 4. Retrieve Data Using the API

Once the API access credentials have been generated, navigate to the
**API Access Details** section.

This section provides the following information:

- **Endpoint:** The API URL from which the data can be retrieved.
- **Authorization Token:** The token required to authenticate your API requests.

To retrieve data programmatically, you must include the provided authorization
token in the `Authorization` header of your HTTP request.

### Example API Request

Using cURL:

```bash
curl -X GET "<ENDPOINT_URL>" \
  -H "Authorization: <AUTHORIZATION_TOKEN>"
```

Using Python:

```python
import requests

url = "<ENDPOINT_URL>"

headers = {
    "Authorization": "<AUTHORIZATION_TOKEN>"
}

response = requests.get(url, headers=headers)
response.raise_for_status()

print(response.json())
```

Replace `<ENDPOINT_URL>` and `<AUTHORIZATION_TOKEN>` with the corresponding
values displayed in the **API Access Details** section.

### 4.1 Understanding the API Response

The structure and format of the returned data may vary depending on the
selected data offer. Some endpoints return simple JSON records, while others
may return nested JSON objects, arrays, metadata or paginated responses.

If the data cannot be displayed using the Local Catalog's data preview
feature, use the cURL command provided above to inspect the complete API
response in your terminal. Alternatively, you can use an API testing tool
such as Postman.

Inspect the response structure before integrating the data into your
application to ensure that you are accessing the relevant fields.

### 4.2 Handling Paginated Data

Some data offers contain large datasets that cannot be returned in a single
API response. These endpoints use pagination to divide the dataset into
smaller, more manageable batches.

For example, an API response may have the following structure:

```json
{
  "page": 1,
  "pageSize": 100,
  "total": 245767,
  "items": [
    {
      "time": "2019-01-01T00:00:00Z",
      "entity_id": 5408,
      "pm1": null,
      "pm10": 11.4,
      "pm25": null,
      "o3": 57.4,
      "no2": 7.0
    }
  ]
}
```

In this example:

- `page`: The current page number.
- `pageSize`: The number of records requested per page.
- `total`: The total number of records available.
- `items`: The array containing the actual data records.

Although the dataset contains 245,767 records, the API returns only
100 records per page by default in this example.

To retrieve additional records, use the pagination query parameters
supported by the endpoint.

### 4.3 Using Query Parameters

Some endpoints support URL query parameters that allow you to control
the amount of data returned and filter records according to your
requirements.

For example, the following parameters are supported by certain
time-series data endpoints:

| Parameter | Description | Example |
|-----------|-------------|---------|
| `page` | Specifies the page number to retrieve. | `page=2` |
| `pageSize` | Specifies the number of records requested per page. | `pageSize=200` |
| `fromTime` | Specifies the start of the requested time range. | `fromTime=2019-01-01T00:00:00Z` |
| `toTime` | Specifies the end of the requested time range. | `toTime=2019-01-07T23:59:59Z` |

#### Retrieve the Next Page

```bash
curl -X GET "<ENDPOINT_URL>?page=2&pageSize=100" \
  -H "Authorization: <AUTHORIZATION_TOKEN>"
```

#### Increase the Number of Records per Page

```bash
curl -X GET "<ENDPOINT_URL>?page=1&pageSize=200" \
  -H "Authorization: <AUTHORIZATION_TOKEN>"
```

#### Retrieve Data Within a Specific Time Range

```bash
curl -X GET "<ENDPOINT_URL>?fromTime=2019-01-01T00:00:00Z&toTime=2019-01-07T23:59:59Z&page=1&pageSize=100" \
  -H "Authorization: <AUTHORIZATION_TOKEN>"
```

Multiple query parameters can be combined using the `&` separator.

> [!NOTE]
> The supported query parameters may vary depending on the selected
> data offer and its underlying API. Not all endpoints support
> pagination or time-based filtering.

### 4.4 Extracting the Required Data

When working with nested or paginated JSON responses, the actual data
records may be contained within a specific field rather than directly
in the root of the response.

For example, in the paginated response shown above, the actual data
records are contained within the `items` array. The remaining fields
provide metadata about the response and its pagination.

The following Python example demonstrates how to retrieve a specific
page and extract only the data records:

```python
import requests

url = "<ENDPOINT_URL>"

headers = {
    "Authorization": "<AUTHORIZATION_TOKEN>"
}

params = {
    "page": 1,
    "pageSize": 100,
    "fromTime": "2019-01-01T00:00:00Z",
    "toTime": "2019-01-07T23:59:59Z"
}

response = requests.get(url, headers=headers, params=params)
response.raise_for_status()

data = response.json()

# Extract the actual data records
items = data["items"]

print(items)
```

This example assumes that the endpoint supports the specified query
parameters and returns its records within an `items` array. Adjust
the parameters and field names according to the selected API's
response structure.

### 4.5 Best Practices for Data Retrieval

When retrieving data from large datasets, participants are encouraged to
follow these practices:

- Retrieve only the data required for your hackathon project.
- Use time-based filters where supported to limit the amount of data returned.
- Use pagination to retrieve large datasets in smaller batches.
- Start with a reasonable page size, such as 100 or 200 records, and
  adjust it according to your requirements and the API's supported limits.
- Avoid excessively large page sizes, as these may result in slow
  responses, request timeouts or unnecessary load on the data provider.
- Inspect the API response structure before processing the data.
- Avoid unnecessary or repeated API requests.
- Keep your authorisation token secure and do not commit it to public
  repositories.

> [!IMPORTANT]
> Do not attempt to retrieve an entire large dataset in a single request.
> Use the available filtering and pagination parameters to retrieve
> the relevant data efficiently.

## 5. Preview the Data

The Local Catalog provides a **Show Data** feature that allows participants
to preview the data returned by an endpoint directly within the application.

This feature is provided for convenience and is designed primarily to
display simple, tabular data.

### Limitations of the Data Preview

Depending on the structure and complexity of the API response, the data
preview may not be able to display the returned data in a table.

Examples of responses that may not be displayed correctly include:

- Nested JSON objects.
- Complex JSON structures.
- Responses containing multiple nested arrays.
- Paginated responses containing metadata and data records.
- Large or non-tabular datasets.

If the preview does not display any data, this does not necessarily
indicate that the endpoint is unavailable or that the data transfer
has failed. The returned data structure may simply be incompatible
with the table-based preview.

In such cases, use the cURL command described in the
**Retrieve Data Using the API** section to inspect the raw API
response directly in your terminal.

You can also use Postman or retrieve the data programmatically using
your preferred programming language.

> [!NOTE]
> The **Show Data** feature is intended as a convenient way to preview
> data and should not be treated as a complete representation of the
> available dataset. Participants should use the provided API endpoint
> and authorisation token for actual data retrieval, processing and
> integration into their hackathon applications.
