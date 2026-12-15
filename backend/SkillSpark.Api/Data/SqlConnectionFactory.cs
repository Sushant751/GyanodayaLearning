using System.Data;
using Microsoft.Data.SqlClient;

namespace SkillSpark.Api.Data;

public interface IDbConnectionFactory
{
    IDbConnection CreateConnection();
    IDbConnection CreateMasterConnection();
}

public class SqlConnectionFactory : IDbConnectionFactory
{
    private readonly string _connectionString;
    private readonly string _masterConnectionString;

    public SqlConnectionFactory(IConfiguration configuration)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("DefaultConnection is not configured.");
        _masterConnectionString = configuration.GetConnectionString("MasterConnection")
            ?? throw new InvalidOperationException("MasterConnection is not configured.");
    }

    public IDbConnection CreateConnection() => new SqlConnection(_connectionString);

    public IDbConnection CreateMasterConnection() => new SqlConnection(_masterConnectionString);
}
